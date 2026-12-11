import { defineManifest } from '@crxjs/vite-plugin'
import packageJson from './package.json' with { type: 'json' }
import identity from './relay/identity.json' with { type: 'json' }

export default defineManifest({
  manifest_version: 3,
  name: '__MSG_appName__',
  description: '__MSG_appDescription__',
  version: packageJson.version,
  default_locale: 'en',
  // Fixes the extension ID, which the relay's host manifest has to name.
  key: identity.extensionKey,
  minimum_chrome_version: '116',
  permissions: ['activeTab', 'contextMenus', 'nativeMessaging', 'notifications', 'scripting'],
  background: { service_worker: 'src/background.ts', type: 'module' },
  action: { default_title: '__MSG_actionTitle__' },
  icons: {
    16: 'icons/icon16.png',
    32: 'icons/icon32.png',
    48: 'icons/icon48.png',
    128: 'icons/icon128.png',
  },
})
