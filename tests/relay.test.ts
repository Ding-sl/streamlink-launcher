import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import identity from '../relay/identity.json'

const FAKE_STREAMLINK = resolve('tests/fixtures/fakeStreamlink.mjs')
const POWERSHELL = ['powershell.exe', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File']
const RUN_LIKE_FIREFOX = [...POWERSHELL, resolve('tests/fixtures/runLikeFirefox.ps1')]

const RELAYS = [
  { name: 'Node', script: 'relay.mjs', overlay: 'overlay.mjs', command: [process.execPath], isSupported: true },
  {
    name: 'PowerShell',
    script: 'relay.ps1',
    overlay: 'overlay.ps1',
    command: POWERSHELL,
    isSupported: process.platform === 'win32',
  },
]

function frame(message: unknown): Buffer {
  const body = Buffer.from(typeof message === 'string' ? message : JSON.stringify(message))
  const header = Buffer.alloc(4)
  header.writeUInt32LE(body.length)
  return Buffer.concat([header, body])
}

function unframe(output: Buffer): unknown[] {
  const messages: unknown[] = []
  let start = 0
  while (start < output.length) {
    const end = start + 4 + output.readUInt32LE(start)
    expect(end).toBeLessThanOrEqual(output.length)
    messages.push(JSON.parse(output.toString('utf8', start + 4, end)))
    start = end
  }
  return messages
}

// Every relay must pass the same suite: see docs/relay-protocol.md.
describe.each(RELAYS.filter(({ isSupported }) => isSupported))('$name relay', ({ name, script, overlay, command }) => {
  let dir: string

  function configure(streamlinkCommand: string[]): void {
    writeFileSync(join(dir, 'config.json'), JSON.stringify({ command: streamlinkCommand }))
  }

  async function exchange(input: Buffer, launcher: string[] = []): Promise<unknown[]> {
    const [file, ...args] = [...launcher, ...command, join(dir, script)]
    const relay = spawn(file, args, { windowsHide: true })
    const chunks: Buffer[] = []
    relay.stdout.on('data', (chunk: Buffer) => chunks.push(chunk))
    relay.stdin.end(input)
    await new Promise((done) => relay.once('close', done))

    return unframe(Buffer.concat(chunks))
  }

  const sendForAll = (message: unknown) => exchange(frame(message))

  /** For the requests that get a single response. */
  async function send(message: unknown): Promise<unknown> {
    const responses = await sendForAll(message)
    expect(responses).toHaveLength(1)
    return responses[0]
  }

  const argsPath = () => join(dir, 'args.json')
  const streamlinkArgs = () => JSON.parse(readFileSync(argsPath(), 'utf8')) as string[]
  const overlayText = () => {
    if (!existsSync(argsPath())) return undefined
    const playerArgs = streamlinkArgs().find((arg) => arg.startsWith('--player-args='))
    const path = playerArgs?.match(/--marq-file="(.+)"$/)?.[1]
    return path && readFileSync(path, 'utf8')
  }

  function writeSecretLog(session: string, streamlinkId: number): string {
    const path = join(dir, 'logs', `${session}.log`)
    mkdirSync(join(dir, 'logs'), { recursive: true })
    writeFileSync(path, 'Unable to open URL: https://example.com/?token=secret (é)\n')
    writeFileSync(join(dir, 'logs', `${session}.pid`), String(streamlinkId))
    return path
  }

  beforeAll(() => {
    // The space checks that paths get quoted.
    dir = mkdtempSync(join(tmpdir(), 'streamlink launcher '))
    for (const file of [script, overlay, 'overlay-texts.json', 'log-secrets.json']) copyFileSync(join('relay', file), join(dir, file))
  })

  beforeEach(() => {
    rmSync(argsPath(), { force: true })
    configure([process.execPath, FAKE_STREAMLINK])
  })

  // Retries: the fake Streamlink outlives the last test for a moment and holds its log.
  afterAll(() => rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }), 30_000)

  it('opens a live channel', async () => {
    expect(await send({ kind: 'live', channel: 'mynthos', streams: '720p60,720p,best', language: 'en' })).toEqual({ ok: true })
    const args = streamlinkArgs()
    expect(readFileSync(args[3].replace(/\.log$/, '.pid'), 'utf8')).toMatch(/^\d+$/)
    expect(args.slice(0, 3)).toEqual(['--loglevel', 'info', '--logfile'])
    expect(args[4]).toMatch(/^--player-args=--sub-source=marq --marq-position=8 --marq-file="[^\\"]+\.txt"$/)
    expect(args.slice(5)).toEqual(['https://www.twitch.tv/mynthos', '720p60,720p,best'])
  })

  // The Node relay is not available in Firefox on Windows: see docs/adr/0009-launch-through-wmi.md.
  it.runIf(name === 'PowerShell')('leaves Streamlink running after Firefox has ended the relay', async () => {
    const request = { kind: 'live', channel: 'mynthos', streams: 'best', language: 'en' }
    expect(await exchange(frame(request), RUN_LIKE_FIREFOX)).toEqual([{ ok: true }])
    const streamlinkId = Number(readFileSync(streamlinkArgs()[3].replace(/\.log$/, '.pid'), 'utf8'))
    expect(() => process.kill(streamlinkId, 0)).not.toThrow()
  })

  it('resumes a video where it was', async () => {
    const request = { kind: 'video', videoId: '2345678901', offsetSeconds: 3725, streams: 'best', language: 'en' }
    expect(await send(request)).toEqual({ ok: true })
    expect(streamlinkArgs().slice(5)).toEqual([
      '--hls-start-offset', '1h2m5s', 'https://www.twitch.tv/videos/2345678901', 'best',
    ])
  })

  it('opens a video from its start', async () => {
    const request = { kind: 'video', videoId: '2345678901', offsetSeconds: 0, streams: 'best', language: 'en' }
    expect(await send(request)).toEqual({ ok: true })
    expect(streamlinkArgs()).not.toContain('--hls-start-offset')
  })

  it('announces a pre-roll ad, then the stream', async () => {
    const request = { kind: 'live', channel: 'preroll', streams: 'best', language: 'en' }
    expect(await sendForAll(request)).toEqual([{ event: 'ad' }, { ok: true }])
  })

  it('reports a failure that follows a pre-roll ad', async () => {
    const request = { kind: 'live', channel: 'preroll_noplayer', streams: 'best', language: 'en' }
    expect(await sendForAll(request)).toEqual([
      { event: 'ad' },
      { ok: false, code: 'streamlink_failed', detail: 'Failed to start player' },
    ])
  })

  it('has VLC show a mid-roll ad, then nothing', async () => {
    const response = send({ kind: 'live', channel: 'midroll', streams: 'best', language: 'fr' })
    await expect.poll(overlayText, { timeout: 10_000 }).toBe('Pub en cours (30 s), reprise bientôt')
    await expect.poll(overlayText, { timeout: 10_000 }).toBe(' ')
    expect(await response).toEqual({ ok: true })
  })

  it('reports an offline channel', async () => {
    expect(await send({ kind: 'live', channel: 'offline', streams: 'best', language: 'en' })).toEqual({
      ok: false,
      code: 'stream_unavailable',
      detail: 'No playable streams found on this URL: https://www.twitch.tv/offline',
    })
  })

  it('reports a failure that follows the announcement of the player, without its URL', async () => {
    expect(await send({ kind: 'live', channel: 'nodata', streams: 'best', language: 'en' })).toEqual({
      ok: false, code: 'streamlink_failed', detail: 'Could not open stream [hidden], tried 1 times, exiting',
    })
  })

  it('hides the secrets of the log once Streamlink has stopped', async () => {
    await send({ kind: 'live', channel: 'nodata', streams: 'best', language: 'en' })
    const log = () => readFileSync(streamlinkArgs()[3], 'utf8')
    await expect.poll(log, { timeout: 10_000 }).not.toContain('secret')
    expect(log().match(/\[hidden\]/g)).toHaveLength(4)
    expect(log()).toContain('Could not open stream [hidden] (No data)')
  })

  it('hides the secrets of a log left by an interrupted session', async () => {
    const path = writeSecretLog('interrupted', spawnSync(process.execPath, ['--version']).pid)
    await send({ kind: 'live', channel: 'offline', streams: 'best', language: 'en' })
    expect(readFileSync(path, 'utf8')).toBe('Unable to open URL: [hidden] (é)\n')
  })

  it.each([
    { state: 'stopped', processId: () => spawnSync(process.execPath, ['--version']).pid, isKept: false },
    { state: 'running', processId: () => process.pid, isKept: true },
  ])('deletes the expired files of a session unless it is running: $state', async ({ state, processId, isKept }) => {
    const logPath = writeSecretLog(`expired-${state}`, processId())
    const paths = ['.log', '.pid', '.txt'].map((extension) => logPath.replace('.log', extension))
    writeFileSync(paths[2], ' ')
    for (const path of paths) utimesSync(path, 0, 0)
    await send({ kind: 'live', channel: 'offline', streams: 'best', language: 'en' })
    expect(paths.map((path) => existsSync(path))).toEqual([isKept, isKept, isKept])
  })

  it('leaves the log of a running session alone', async () => {
    const path = writeSecretLog('running', process.pid)
    await send({ kind: 'live', channel: 'offline', streams: 'best', language: 'en' })
    expect(readFileSync(path, 'utf8')).toContain('secret')
  })

  it('launches even when an expired log cannot be deleted', async () => {
    const path = join(dir, 'logs', 'not-deletable')
    mkdirSync(path, { recursive: true })
    utimesSync(path, 0, 0)
    expect(await send({ kind: 'live', channel: 'mynthos', streams: 'best', language: 'en' })).toEqual({ ok: true })
  })

  it('reports a missing Streamlink', async () => {
    configure([join(dir, 'missing.exe')])
    expect(await send({ kind: 'live', channel: 'mynthos', streams: 'best', language: 'en' })).toMatchObject({
      ok: false, code: 'streamlink_not_found',
    })
  })

  it.each<[string, unknown]>([
    ['invalid JSON', '{'],
    ['a JSON scalar', 42],
    ['null', null],
    ['an unknown kind', { kind: 'clip', channel: 'mynthos', streams: 'best', language: 'en' }],
    ['a list', [{ kind: 'live', channel: 'mynthos', streams: 'best', language: 'en' }]],
    ['a list as kind', { kind: ['live'], channel: 'mynthos', streams: 'best', language: 'en' }],
    ['a missing channel', { kind: 'live', streams: 'best', language: 'en' }],
    ['an unknown language', { kind: 'live', channel: 'mynthos', streams: 'best', language: 'de' }],
    ['a missing language', { kind: 'live', channel: 'mynthos', streams: 'best' }],
    ['missing streams', { kind: 'live', channel: 'mynthos', language: 'en' }],
    ['an option as channel', { kind: 'live', channel: '--player=calc', streams: 'best', language: 'en' }],
    ['a path as channel', { kind: 'live', channel: '../x', streams: 'best', language: 'en' }],
    ['a trailing newline', { kind: 'live', channel: 'mynthos\n', streams: 'best', language: 'en' }],
    ['a list as channel', { kind: 'live', channel: ['mynthos'], streams: 'best', language: 'en' }],
    ['an option as streams', { kind: 'live', channel: 'mynthos', streams: '--player=calc', language: 'en' }],
    ['a command in streams', { kind: 'live', channel: 'mynthos', streams: 'best & calc', language: 'en' }],
    ['a non-numeric video', { kind: 'video', videoId: 'abc', offsetSeconds: 0, streams: 'best', language: 'en' }],
    ['a text offset', { kind: 'video', videoId: '1', offsetSeconds: '5', streams: 'best', language: 'en' }],
    ['a fractional offset', { kind: 'video', videoId: '1', offsetSeconds: 1.5, streams: 'best', language: 'en' }],
    ['a negative offset', { kind: 'video', videoId: '1', offsetSeconds: -1, streams: 'best', language: 'en' }],
    ['a huge offset', { kind: 'video', videoId: '1', offsetSeconds: 99_999_999, streams: 'best', language: 'en' }],
    ['an oversized message', { kind: 'live', channel: 'a'.repeat(5000), streams: 'best', language: 'en' }],
  ])('rejects %s without running anything', async (_, message) => {
    expect(await send(message)).toMatchObject({ ok: false, code: 'invalid_request' })
    expect(existsSync(argsPath())).toBe(false)
  })

  it('rejects a truncated message', async () => {
    expect(await exchange(Buffer.from([50, 0, 0, 0, 123]))).toMatchObject([{ ok: false, code: 'invalid_request' }])
  })
})

describe('identity.json', () => {
  it('names the extension ID derived from the key', () => {
    const digest = createHash('sha256').update(Buffer.from(identity.extensionKey, 'base64')).digest('hex')
    const extensionId = [...digest.slice(0, 32)].map((digit) => 'abcdefghijklmnop'[parseInt(digit, 16)]).join('')
    expect(identity.extensionId).toBe(extensionId)
  })
})
