#!/usr/bin/env node
// Installs the relay on Linux or macOS. UNTESTED so far: see the README.
//   node install-unix.mjs [streamlink command…]   install
//   node install-unix.mjs --remove                uninstall
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const CONFIG_DIR = process.env.XDG_CONFIG_HOME || '.config'
const MAC_DIR = 'Library/Application Support'
// The folder that shows a browser is there, and the one where it looks for host manifests.
const browser = (dir, hostsName) => ({ dir, hostsDir: join(dir, hostsName) })
const BROWSERS = {
  linux: {
    chromium: ['google-chrome', 'microsoft-edge', 'vivaldi', 'chromium']
      .map((name) => browser(join(CONFIG_DIR, name), 'NativeMessagingHosts')),
    // Not created if missing: a new ~/.mozilla would make a recent Firefox move its profiles there.
    firefox: ['.mozilla', join(CONFIG_DIR, 'mozilla')].map((dir) => browser(dir, 'native-messaging-hosts')),
  },
  darwin: {
    chromium: ['Google/Chrome', 'Microsoft Edge', 'Vivaldi', 'Chromium']
      .map((name) => browser(join(MAC_DIR, name), 'NativeMessagingHosts')),
    firefox: [{ dir: join(MAC_DIR, 'Firefox'), hostsDir: join(MAC_DIR, 'Mozilla', 'NativeMessagingHosts') }],
  },
}

const sourceDir = dirname(fileURLToPath(import.meta.url))
const installDir = join(homedir(), '.local', 'share', 'streamlink-launcher')
const RELAY_FILES = ['relay.mjs', 'overlay.mjs', 'overlay-texts.json', 'log-secrets.json']
const { hostName, extensionId, firefoxExtensionId } = JSON.parse(readFileSync(join(sourceDir, 'identity.json'), 'utf8'))
const [firstArg] = process.argv.slice(2)

const browsers = BROWSERS[process.platform]
if (!browsers) fail('This installer is for Linux and macOS. On Windows, use install.ps1.')
const chromiumManifests = hostManifestPaths(browsers.chromium)
const firefoxManifests = hostManifestPaths(browsers.firefox)

if (firstArg === '--remove') {
  for (const path of [...chromiumManifests, ...firefoxManifests, installDir]) rmSync(path, { recursive: true, force: true })
  console.log('Streamlink Launcher relay removed.')
} else {
  install()
}

function hostManifestPaths(candidates) {
  return candidates
    .filter(({ dir }) => existsSync(resolve(homedir(), dir)))
    .map(({ hostsDir }) => resolve(homedir(), hostsDir, `${hostName}.json`))
}

function install() {
  if (chromiumManifests.length + firefoxManifests.length === 0) {
    fail('No supported browser found: Chrome, Chromium, Edge, Firefox or Vivaldi.')
  }
  const command = findStreamlink()

  mkdirSync(installDir, { recursive: true })
  for (const file of RELAY_FILES) copyFileSync(join(sourceDir, file), join(installDir, file))
  writeFileSync(join(installDir, 'config.json'), JSON.stringify({ command }, null, 2))

  // Browsers start with a minimal PATH, hence the absolute path to Node.
  const launcherPath = join(installDir, 'relay.sh')
  writeFileSync(
    launcherPath,
    `#!/bin/sh\nexec ${shellQuote(realpathSync(process.execPath))} ${shellQuote(join(installDir, 'relay.mjs'))}\n`,
    { mode: 0o755 },
  )

  // Firefox refuses a manifest meant for Chromium, hence one per family of browsers.
  registerRelay(chromiumManifests, launcherPath, { allowed_origins: [`chrome-extension://${extensionId}/`] })
  registerRelay(firefoxManifests, launcherPath, { allowed_extensions: [firefoxExtensionId] })
  console.log(`Streamlink Launcher relay installed.\n  Folder:     ${installDir}\n  Streamlink: ${command.join(' ')}`)
}

function registerRelay(manifestPaths, launcherPath, allowedCallers) {
  const manifest = {
    name: hostName,
    description: 'Streamlink Launcher relay',
    path: launcherPath,
    type: 'stdio',
    ...allowedCallers,
  }
  for (const path of manifestPaths) {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, JSON.stringify(manifest, null, 2))
  }
}

// Accepts a whole command, for installs such as: flatpak run …
function findStreamlink() {
  const [name = 'streamlink', ...args] = process.argv.slice(2)
  try {
    const path = execFileSync('/bin/sh', ['-c', 'command -v "$1"', 'sh', name], { encoding: 'utf8' }).trim()
    // Absolute: browsers have another working directory and a minimal PATH.
    return [resolve(path), ...args]
  } catch {
    return fail(`${name} not found. Install Streamlink, or pass its command as arguments.`)
  }
}

function shellQuote(text) {
  return `'${text.replaceAll("'", "'\\''")}'`
}

function fail(message) {
  console.error(message)
  process.exit(1)
}
