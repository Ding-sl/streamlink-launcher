// Tells VLC what to show during ads, then hides the secrets of the Streamlink log.
// Node version: must behave exactly like overlay.ps1.
//   node overlay.mjs <Streamlink log> <overlay file> <Streamlink process ID> <language>
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const POLL_INTERVAL_MS = 500
const NO_TEXT = ' '

const [logPath, overlayPath, streamlinkId, language] = process.argv.slice(2)
const scriptDir = dirname(fileURLToPath(import.meta.url))
const texts = JSON.parse(readFileSync(join(scriptDir, 'overlay-texts.json'), 'utf8'))[language]

function isRunning(processId) {
  try {
    return process.kill(processId, 0)
  } catch {
    return false
  }
}

function overlayText(log) {
  const recentLog = log.split('Resuming stream output').at(-1)
  if (!recentLog.includes('Filtering out segments')) return NO_TEXT
  const duration = [...recentLog.matchAll(/advertisement break of (\d+) second/g)].at(-1)
  return duration ? texts.timedAd.replace('{seconds}', duration[1]) : texts.ad
}

let shownText = NO_TEXT
while (isRunning(Number(streamlinkId))) {
  try {
    const text = overlayText(readFileSync(logPath, 'utf8'))
    if (text !== shownText) {
      writeFileSync(overlayPath, text)
      shownText = text
    }
  } catch {
    // File not created yet, or locked: try again at the next poll.
  }
  await sleep(POLL_INTERVAL_MS)
}

// Leaves the relay enough time to read the log of a failed launch.
await sleep(POLL_INTERVAL_MS)
const log = readFileSync(logPath, 'utf8')
const { pattern, replacement } = JSON.parse(readFileSync(join(scriptDir, 'log-secrets.json'), 'utf8'))
const safeLog = log.replace(new RegExp(pattern, 'g'), replacement)
if (safeLog !== log) writeFileSync(logPath, safeLog)
