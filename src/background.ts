import identity from '../relay/identity.json'
import {
  BEST_STREAMS, QUALITY_MENU, buildLaunchRequest, errorMessageKey, isAdNotice, isLaunchResponse,
  type LaunchRequest,
} from './core/launch'
import { chatUrl, parseTwitchUrl, type TwitchTarget } from './core/twitchUrl'

const IS_FIREFOX = import.meta.env.MODE === 'firefox'

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.contextMenus.removeAll()
  for (const { id, messageKey } of QUALITY_MENU) {
    chrome.contextMenus.create({ id, title: chrome.i18n.getMessage(messageKey), contexts: ['action'] })
  }
})

chrome.action.onClicked.addListener((tab) => {
  void launchFromTab(tab, BEST_STREAMS)
})

chrome.contextMenus.onClicked.addListener((info, tab) => {
  const quality = QUALITY_MENU.find(({ id }) => id === info.menuItemId)
  if (quality && tab) void launchFromTab(tab, quality.streams)
})

async function launchFromTab(tab: chrome.tabs.Tab, streams: string): Promise<void> {
  // activeTab exposes the URL of the clicked tab only, so there is no host permission to ask for.
  const target = tab.url ? parseTwitchUrl(tab.url) : null
  if (!target || tab.id === undefined) return notify('errorNotTwitch')

  const { id: tabId, url } = tab
  const position = target.kind === 'video' ? await readVideoPosition(tabId) : 0
  const request = buildLaunchRequest(target, streams, position, chrome.i18n.getMessage('relayLanguage'))

  const adNotificationId = crypto.randomUUID()
  let release: Promise<void> | undefined
  const releaseOnce = () => (release ??= releaseTab(tabId, url, target))

  const hasStarted = await startStreamlink(request, () => {
    void notify('adInProgress', { id: adNotificationId, requireInteraction: true })
    void releaseOnce()
  })

  await chrome.notifications.clear(adNotificationId)
  if (hasStarted) await releaseOnce()
}

/** Asks the relay to start Streamlink. Reports the failure and returns false if it could not. */
async function startStreamlink(request: LaunchRequest, onAd: () => void): Promise<boolean> {
  let response: unknown
  try {
    response = await askRelay(request, onAd)
  } catch (error) {
    console.error('Relay unreachable', error)
    await notify('errorRelayUnreachable')
    return false
  }

  if (!isLaunchResponse(response)) {
    console.error('Unexpected relay response', response)
    await notify('errorLaunchFailed')
    return false
  }
  if (response.ok) return true

  console.error('Streamlink launch failed', response)
  await notify(errorMessageKey(response.code), { detail: response.detail })
  return false
}

/** Resolves with the relay's response. The open port keeps the service worker alive until then. */
function askRelay(request: LaunchRequest, onAd: () => void): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const port = chrome.runtime.connectNative(identity.hostName)
    port.onMessage.addListener((message: unknown) => {
      if (isAdNotice(message)) onAd()
      else resolve(message)
    })
    // The relay also disconnects after its response, when rejecting has no effect.
    port.onDisconnect.addListener(() => reject(new Error(chrome.runtime.lastError?.message)))
    port.postMessage(request)
  })
}

/** Stops the Twitch player: chat only for a live channel, pause for a video. */
async function releaseTab(tabId: number, launchedUrl: string | undefined, target: TwitchTarget): Promise<void> {
  // Streamlink takes a few seconds to start: leave the tab alone if it has been closed or moved on.
  const current = await chrome.tabs.get(tabId).catch(() => null)
  if (current?.url !== launchedUrl) return

  if (target.kind === 'video') {
    await runInTab(tabId, () => document.querySelector('video')?.pause())
  } else if (launchedUrl !== chatUrl(target.channel)) {
    await chrome.tabs.update(tabId, { url: chatUrl(target.channel) })
  }
}

async function readVideoPosition(tabId: number): Promise<number> {
  return (await runInTab(tabId, () => document.querySelector('video')?.currentTime ?? 0)) ?? 0
}

async function runInTab<T>(tabId: number, func: () => T) {
  try {
    const [injection] = await chrome.scripting.executeScript({ target: { tabId }, func })
    return injection?.result
  } catch (error) {
    console.warn('Could not reach the Twitch player', error)
    return undefined
  }
}

interface NotifyOptions {
  id?: string
  detail?: string
  requireInteraction?: boolean
}

async function notify(messageKey: string, options: NotifyOptions = {}): Promise<void> {
  const { id = crypto.randomUUID(), detail = '', requireInteraction = false } = options
  await chrome.notifications.create(id, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon128.png'),
    title: chrome.runtime.getManifest().name,
    message: [chrome.i18n.getMessage(messageKey), detail].filter(Boolean).join('\n'),
    // Firefox rejects the options that it does not know.
    ...(!IS_FIREFOX && { requireInteraction }),
  })
}
