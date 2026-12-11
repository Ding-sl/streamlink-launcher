import { describe, expect, it } from 'vitest'
import { buildLaunchRequest, errorMessageKey, isAdNotice, isLaunchResponse } from './launch'

describe('buildLaunchRequest', () => {
  it('leaves the position out for a live channel', () => {
    expect(buildLaunchRequest({ kind: 'live', channel: 'mynthos' }, 'best', 42, 'fr')).toEqual({
      kind: 'live', channel: 'mynthos', streams: 'best', language: 'fr',
    })
  })

  it('resumes a video at a whole second', () => {
    expect(buildLaunchRequest({ kind: 'video', videoId: '123' }, 'best', 61.9, 'fr')).toEqual({
      kind: 'video', videoId: '123', offsetSeconds: 61, streams: 'best', language: 'fr',
    })
  })

  it('never sends a negative offset', () => {
    const request = buildLaunchRequest({ kind: 'video', videoId: '123' }, 'best', -3, 'fr')
    expect(request).toMatchObject({ offsetSeconds: 0 })
  })
})

describe('isAdNotice', () => {
  it('tells an ad notice from a response', () => {
    expect(isAdNotice({ event: 'ad' })).toBe(true)
    for (const value of [null, undefined, 'ad', {}, { event: 'other' }, { ok: true }]) {
      expect(isAdNotice(value)).toBe(false)
    }
  })
})

describe('isLaunchResponse', () => {
  it.each([{ ok: true }, { ok: false, code: 'x', detail: '' }])('accepts %j', (value) => {
    expect(isLaunchResponse(value)).toBe(true)
  })

  it.each([null, undefined, 'ok', {}, { ok: 'true' }, { ok: false }, { ok: false, code: 1, detail: '' }])(
    'rejects %j',
    (value) => expect(isLaunchResponse(value)).toBe(false),
  )
})

describe('errorMessageKey', () => {
  it('has a generic message for unknown codes', () => {
    expect(errorMessageKey('stream_unavailable')).toBe('errorStreamUnavailable')
    expect(errorMessageKey('whatever')).toBe('errorLaunchFailed')
  })
})
