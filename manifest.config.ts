import { defineManifest } from '@crxjs/vite-plugin'
import packageJson from './package.json' with { type: 'json' }
import identity from './relay/identity.json' with { type: 'json' }

const BACKGROUND_SCRIPT = 'src/background.ts'

const commonManifest = {
  manifest_version: 3 as const,
  description: '__MSG_appDescription__',
  version: packageJson.version,
  default_locale: 'en',
  permissions: ['activeTab', 'contextMenus', 'nativeMessaging', 'notifications', 'scripting'],
  action: { default_title: '__MSG_actionTitle__' },
  icons: {
    16: 'icons/icon16.png',
    32: 'icons/icon32.png',
    48: 'icons/icon48.png',
    128: 'icons/icon128.png',
  },
}

// Both manifests set the extension ID, which the relay's host manifests have to name.
export const chromiumManifest = defineManifest({
  ...commonManifest,
  name: '__MSG_appName__',
  key: identity.extensionKey,
  minimum_chrome_version: '120',
  background: { service_worker: BACKGROUND_SCRIPT, type: 'module' },
})

// See docs/adr/0008-firefox.md.
export const firefoxManifest = defineManifest({
  ...commonManifest,
  name: 'Twitch to VLC with Streamlink',
  background: { scripts: [BACKGROUND_SCRIPT], type: 'module' },
  // The logs of the relay name what was watched: private windows must leave no trace.
  incognito: 'not_allowed',
  browser_specific_settings: {
    gecko: {
      id: identity.firefoxExtensionId,
      strict_min_version: '140.0',
      data_collection_permissions: { required: ['none'] },
    },
  },
})
