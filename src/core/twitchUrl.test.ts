import { describe, expect, it } from 'vitest'
import { chatUrl, parseTwitchUrl } from './twitchUrl'

describe('parseTwitchUrl', () => {
  it.each([
    ['https://www.twitch.tv/mynthos', 'mynthos'],
    ['https://www.twitch.tv/mynthos?twitch5=0', 'mynthos'],
    ['https://www.twitch.tv/Mynthos/', 'mynthos'],
    ['https://twitch.tv/some_channel/about', 'some_channel'],
    ['https://m.twitch.tv/mynthos', 'mynthos'],
    ['https://www.twitch.tv/moderator/mynthos', 'mynthos'],
    [chatUrl('mynthos'), 'mynthos'],
  ])('reads a live channel from %s', (url, channel) => {
    expect(parseTwitchUrl(url)).toEqual({ kind: 'live', channel })
  })

  it.each([
    'https://www.twitch.tv/videos/2345678901',
    'https://www.twitch.tv/videos/2345678901?t=1h2m3s',
    'https://www.twitch.tv/mynthos/video/2345678901',
    'https://www.twitch.tv/mynthos/v/2345678901',
  ])('reads a video from %s', (url) => {
    expect(parseTwitchUrl(url)).toEqual({ kind: 'video', videoId: '2345678901' })
  })

  it.each([
    '',
    'not a url',
    'https://www.twitch.tv/',
    'https://www.twitch.tv/directory/category/just-chatting',
    'https://www.twitch.tv/settings/profile',
    'https://www.twitch.tv/videos/abc',
    'https://www.twitch.tv/mynthos/clip/FunnyClipName',
    'https://www.twitch.tv/bad%20name',
    'https://clips.twitch.tv/FunnyClipName',
    'https://nottwitch.tv/mynthos',
    'https://example.com/mynthos',
  ])('ignores %j', (url) => {
    expect(parseTwitchUrl(url)).toBeNull()
  })
})
