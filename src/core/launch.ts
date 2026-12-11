import type { TwitchTarget } from './twitchUrl'

/** Message sent to the relay. `docs/relay-protocol.md` is the contract. */
export type LaunchRequest =
  | { kind: 'live'; channel: string; streams: string; language: string }
  | { kind: 'video'; videoId: string; offsetSeconds: number; streams: string; language: string }

export type LaunchResponse = { ok: true } | { ok: false; code: string; detail: string }

export const BEST_STREAMS = 'best'

// Streamlink tries each name in turn; "best" covers streams that lack the requested quality.
export const QUALITY_MENU = [
  { id: '1080p', messageKey: 'quality1080p', streams: '1080p60,1080p30,1080p,best' },
  { id: '720p', messageKey: 'quality720p', streams: '720p60,720p30,720p,best' },
  { id: '480p', messageKey: 'quality480p', streams: '480p30,480p,best' },
  { id: '360p', messageKey: 'quality360p', streams: '360p30,360p,best' },
  { id: 'audio', messageKey: 'qualityAudio', streams: 'audio_only' },
] as const

export function buildLaunchRequest(
  target: TwitchTarget,
  streams: string,
  positionSeconds: number,
  language: string,
): LaunchRequest {
  if (target.kind === 'live') return { ...target, streams, language }
  return { ...target, offsetSeconds: Math.max(0, Math.floor(positionSeconds)), streams, language }
}

/** The relay sends this before its response when an ad delays the stream. */
export function isAdNotice(value: unknown): boolean {
  return typeof value === 'object' && value !== null && 'event' in value && value.event === 'ad'
}

export function isLaunchResponse(value: unknown): value is LaunchResponse {
  if (typeof value !== 'object' || value === null || !('ok' in value)) return false
  if (value.ok === true) return true
  return (
    value.ok === false &&
    'code' in value && typeof value.code === 'string' &&
    'detail' in value && typeof value.detail === 'string'
  )
}

const ERROR_MESSAGE_KEYS: Record<string, string> = {
  stream_unavailable: 'errorStreamUnavailable',
  streamlink_not_found: 'errorStreamlinkNotFound',
}

export function errorMessageKey(code: string): string {
  return ERROR_MESSAGE_KEYS[code] ?? 'errorLaunchFailed'
}
