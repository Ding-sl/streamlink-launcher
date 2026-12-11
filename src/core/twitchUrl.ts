export type TwitchTarget =
  | { kind: 'live'; channel: string }
  | { kind: 'video'; videoId: string }

const TWITCH_HOSTS = new Set(['twitch.tv', 'www.twitch.tv', 'm.twitch.tv'])
const CHANNEL_PATTERN = /^[a-z0-9_]{1,25}$/
const VIDEO_ID_PATTERN = /^\d{1,20}$/

// Paths of the form /<prefix>/<channel>/…
const CHANNEL_PREFIXES = new Set(['embed', 'moderator', 'popout'])

// First path segments that are Twitch pages, not channels.
const RESERVED_SEGMENTS = new Set([
  'clips', 'collections', 'directory', 'downloads', 'drops', 'following', 'friends', 'inventory',
  'jobs', 'login', 'p', 'prime', 'products', 'search', 'settings', 'signup', 'store',
  'subscriptions', 'team', 'turbo', 'u', 'videos', 'wallet',
])

function pathSegments(url: string): string[] | null {
  if (!URL.canParse(url)) return null
  const { hostname, pathname } = new URL(url)
  if (!TWITCH_HOSTS.has(hostname)) return null
  return pathname.split('/').filter(Boolean)
}

function videoTarget(videoId: string | undefined): TwitchTarget | null {
  return videoId && VIDEO_ID_PATTERN.test(videoId) ? { kind: 'video', videoId } : null
}

function liveTarget(segment: string | undefined): TwitchTarget | null {
  const channel = segment?.toLowerCase()
  if (!channel || RESERVED_SEGMENTS.has(channel) || !CHANNEL_PATTERN.test(channel)) return null
  return { kind: 'live', channel }
}

/** What a Twitch page shows, or null when there is nothing Streamlink can open from it. */
export function parseTwitchUrl(url: string): TwitchTarget | null {
  const segments = pathSegments(url)
  if (!segments) return null
  const [first, second, third] = segments

  if (first === 'videos') return videoTarget(second)
  if (first && CHANNEL_PREFIXES.has(first)) return liveTarget(second)
  if (second === 'video' || second === 'v') return videoTarget(third)
  if (second === 'clip') return null
  return liveTarget(first)
}

export function chatUrl(channel: string): string {
  return `https://www.twitch.tv/popout/${channel}/chat`
}
