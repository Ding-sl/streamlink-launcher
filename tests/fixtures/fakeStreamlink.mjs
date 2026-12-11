// Stands in for Streamlink: records its arguments, then plays or fails depending on the URL.
// Log lines come in the order of the real Streamlink, which announces the player first.
import { appendFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const OPENING_MS = 1000
const AD_MS = 2000
const PLAYING_MS = 5000
const args = process.argv.slice(2)
const logPath = args[args.indexOf('--logfile') + 1]
const url = args.find((arg) => arg.startsWith('https://'))
const scenario = url.split('/').at(-1)

const log = (line) => appendFileSync(logPath, `${line}\n`)

function fail(message) {
  log(`error: ${message}`)
  process.exit(1)
}

async function playAd() {
  log('[plugins.twitch][info] Detected advertisement break of 30 seconds')
  log('[stream.hls][info] Filtering out segments and pausing stream output')
  await sleep(AD_MS)
}

writeFileSync(join(dirname(logPath), '..', 'args.json'), JSON.stringify(args))
log('[cli][info] Found matching plugin twitch')
if (scenario === 'offline') fail(`No playable streams found on this URL: ${url}`)

log('[cli][info] Opening stream: 1080p60 (hls)')
log('[cli][info] Starting player: vlc')
log('[plugins.twitch][info] Will skip ad segments')
await sleep(OPENING_MS)

if (scenario === 'nodata') {
  log("[cli][error] Try 1/1: Could not open stream <HLSStream ['hls', 'https://example.com/?token=secret']> (No data)")
  log('[stream.hls][warning] Failed to reload playlist: Unable to open URL: https://example.com/secret.m3u8 (403)')
  log('[stream.hls][warning] Max retries exceeded with url: /hls.m3u8?token=secret (timeout)')
  fail("Could not open stream <HLSStream ['hls', 'https://example.com/?token=secret']>, tried 1 times, exiting")
}
if (scenario.startsWith('preroll')) {
  log('[plugins.twitch][info] Waiting for pre-roll ads to finish, be patient')
  await playAd()
  if (scenario === 'preroll_noplayer') fail('Failed to start player')
  log('[stream.hls][info] Resuming stream output')
}
if (scenario === 'midroll') {
  await playAd()
  log('[stream.hls][info] Resuming stream output')
}
await sleep(PLAYING_MS)
