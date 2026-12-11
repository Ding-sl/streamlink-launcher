// Native messaging relay, Node version. Must behave exactly like relay.ps1:
// docs/relay-protocol.md is the contract, tests/relay.test.ts checks both.
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const MAX_MESSAGE_BYTES = 4096
const MAX_OFFSET_SECONDS = 7 * 24 * 3600
const STARTUP_TIMEOUT_MS = 20_000
const SETTLE_MS = 3000
const POLL_INTERVAL_MS = 200
const LOG_RETENTION_MS = 24 * 3600 * 1000

const CHANNEL_PATTERN = /^[a-z0-9_]{1,25}$/
const VIDEO_ID_PATTERN = /^[0-9]{1,20}$/
const STREAMS_PATTERN = /^[a-z0-9_]+(,[a-z0-9_]+){0,9}$/
const LANGUAGE_PATTERN = /^(en|fr)$/

const relayDir = dirname(fileURLToPath(import.meta.url))
const logDir = join(relayDir, 'logs')

class RelayError extends Error {
  constructor(code, detail = '') {
    super(detail)
    this.code = code
  }
}

async function readMessage() {
  let buffer = Buffer.alloc(0)
  for await (const chunk of process.stdin) {
    buffer = Buffer.concat([buffer, chunk])
    if (buffer.length < 4) continue
    const length = buffer.readUInt32LE(0)
    if (length > MAX_MESSAGE_BYTES) throw new Error('message too long')
    if (buffer.length >= 4 + length) return JSON.parse(buffer.toString('utf8', 4, 4 + length))
  }
  throw new Error('incomplete message')
}

function checkString(value, pattern, name) {
  if (typeof value !== 'string' || !pattern.test(value)) throw new Error(`bad ${name}`)
  return value
}

function formatOffset(seconds) {
  return `${Math.floor(seconds / 3600)}h${Math.floor((seconds % 3600) / 60)}m${seconds % 60}s`
}

// VLC shows the first line of the overlay file over the picture.
function toPlayerArgs(overlayPath) {
  // Streamlink splits the value like a shell, hence the quotes and the forward slashes.
  const file = overlayPath.replaceAll('\\', '/')
  return `--player-args=--sub-source=marq --marq-position=8 --marq-file="${file}"`
}

function toStreamlinkArgs(request, logPath, overlayPath) {
  // Never log at the debug level: it would write the user's Twitch token to the log.
  const args = ['--loglevel', 'info', '--logfile', logPath, toPlayerArgs(overlayPath)]
  const streams = checkString(request.streams, STREAMS_PATTERN, 'streams')

  if (request.kind === 'live') {
    const channel = checkString(request.channel, CHANNEL_PATTERN, 'channel')
    return [...args, `https://www.twitch.tv/${channel}`, streams]
  }
  if (request.kind === 'video') {
    const videoId = checkString(request.videoId, VIDEO_ID_PATTERN, 'videoId')
    const offset = request.offsetSeconds
    if (!Number.isInteger(offset) || offset < 0 || offset > MAX_OFFSET_SECONDS) {
      throw new Error('bad offsetSeconds')
    }
    if (offset > 0) args.push('--hls-start-offset', formatOffset(offset))
    return [...args, `https://www.twitch.tv/videos/${videoId}`, streams]
  }
  throw new Error('bad kind')
}

/** The files of a session only differ by their extension. */
function pidPathOf(sessionPath) {
  return sessionPath.replace(/\.\w+$/, '.pid')
}

function isSessionRunning(sessionPath) {
  if (!existsSync(pidPathOf(sessionPath))) return false
  try {
    return process.kill(Number(readFileSync(pidPathOf(sessionPath), 'utf8')), 0)
  } catch {
    return false
  }
}

function prepareLogPath() {
  mkdirSync(logDir, { recursive: true })
  // Logs may hold access tokens. No effect on Windows, where the folder is already private.
  chmodSync(logDir, 0o700)
  for (const name of readdirSync(logDir)) {
    const path = join(logDir, name)
    try {
      if (isSessionRunning(path)) continue
      if (Date.now() - statSync(path).mtimeMs > LOG_RETENTION_MS) rmSync(path, { force: true })
      // The overlay helper normally does it, unless the computer was shut down during a stream.
      else if (name.endsWith('.log')) hideSecretsOfFile(path)
    } catch {
      // In use, or just deleted by another launch: never a reason not to launch.
    }
  }
  return join(logDir, `${randomUUID()}.log`)
}

/** Hides stream URLs, which hold access tokens. */
function hideSecrets(text) {
  const { pattern, replacement } = JSON.parse(readFileSync(join(relayDir, 'log-secrets.json'), 'utf8'))
  return text.replace(new RegExp(pattern, 'g'), replacement)
}

function hideSecretsOfFile(path) {
  const text = readFileSync(path, 'utf8')
  const safeText = hideSecrets(text)
  if (safeText !== text) writeFileSync(path, safeText)
}

function failureFromLog(log) {
  const errorLine = log.split(/\r?\n/).findLast((line) => line.startsWith('error: ')) ?? ''
  const code = errorLine.includes('No playable streams found') ? 'stream_unavailable' : 'streamlink_failed'
  return new RelayError(code, hideSecrets(errorLine.slice('error: '.length)))
}

function isWaitingForAd(log) {
  return log.split('Resuming stream output').at(-1).includes('Waiting for pre-roll ads')
}

/** Shows ads in VLC for as long as Streamlink runs. Detached, so that it outlives the relay. */
function startOverlay({ logPath, overlayPath, language }, streamlinkId) {
  const args = [join(relayDir, 'overlay.mjs'), logPath, overlayPath, String(streamlinkId), language]
  spawn(process.execPath, args, { detached: true, stdio: 'ignore', windowsHide: true })
}

/** Resolves once Streamlink is playing, after announcing any ad; throws if it fails to start. */
async function startStreamlink(session) {
  const { command } = JSON.parse(readFileSync(join(relayDir, 'config.json'), 'utf8'))
  const [file, ...leadingArgs] = command
  // Without this file, VLC would show a default text.
  writeFileSync(session.overlayPath, ' ')
  // Detached, so that Streamlink outlives the relay.
  const child = spawn(file, [...leadingArgs, ...session.args], { detached: true, stdio: 'ignore', windowsHide: true })
  let spawnError = null
  let hasExited = false
  child.once('error', (error) => { spawnError = error })
  child.once('exit', () => { hasExited = true })
  if (child.pid !== undefined) {
    writeFileSync(pidPathOf(session.logPath), String(child.pid))
    startOverlay(session, child.pid)
  }

  const deadline = Date.now() + STARTUP_TIMEOUT_MS
  let hasAnnouncedAd = false
  let playingSince = null
  for (;;) {
    await sleep(POLL_INTERVAL_MS)
    if (spawnError) throw new RelayError('streamlink_not_found', spawnError.message)
    // Sampled before reading the log, so the log of an exited process is complete.
    const isOver = hasExited
    const log = existsSync(session.logPath) ? readFileSync(session.logPath, 'utf8') : ''
    if (isOver) throw failureFromLog(log)

    if (isWaitingForAd(log)) {
      if (!hasAnnouncedAd) await respond({ event: 'ad' })
      hasAnnouncedAd = true
      playingSince = null
    } else if (log.includes('Starting player')) {
      // Streamlink logs this before it opens the stream, which may still fail.
      playingSince ??= Date.now()
      if (Date.now() - playingSince >= SETTLE_MS) return
    } else if (Date.now() >= deadline) {
      // Slow but still running: let it go on.
      return
    }
  }
}

async function handleMessage() {
  const logPath = prepareLogPath()
  const overlayPath = logPath.replace(/\.log$/, '.txt')
  let session
  try {
    const request = await readMessage()
    const language = checkString(request.language, LANGUAGE_PATTERN, 'language')
    session = { logPath, overlayPath, language, args: toStreamlinkArgs(request, logPath, overlayPath) }
  } catch (error) {
    throw new RelayError('invalid_request', error.message)
  }
  await startStreamlink(session)
}

async function respond(response) {
  const body = Buffer.from(JSON.stringify(response))
  const header = Buffer.alloc(4)
  header.writeUInt32LE(body.length)
  await new Promise((resolve) => process.stdout.write(Buffer.concat([header, body]), resolve))
}

try {
  await handleMessage()
  await respond({ ok: true })
} catch (error) {
  await respond({
    ok: false,
    code: error instanceof RelayError ? error.code : 'relay_error',
    detail: error.message,
  })
}
process.exit(0)
