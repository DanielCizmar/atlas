import { describe, expect, it } from 'vitest'
import { MAX_ALTITUDE_KM, MIN_ALTITUDE_KM, encodeEarthLink, parseEarthLink } from './link'

const solstice = Date.UTC(2026, 11, 21, 20, 50, 12, 640)

describe('encodeEarthLink', () => {
  it('writes a readable versioned query to the second', () => {
    expect(
      encodeEarthLink({
        time: solstice,
        view: { latitude: 48.1486, longitude: 17.1077, altitude: 12_345.6 },
      }),
    ).toBe('v=1&t=2026-12-21T20:50:12Z&at=48.15,17.11,12346')
  })

  it('keeps live time live and bounds the camera', () => {
    expect(
      encodeEarthLink({ time: 'now', view: { latitude: 95, longitude: 190, altitude: 10 } }),
    ).toBe(`v=1&t=now&at=90.00,-170.00,${MIN_ALTITUDE_KM}`)
  })
})

describe('parseEarthLink', () => {
  it('round-trips a fixed scene', () => {
    const view = { latitude: -33.87, longitude: 151.21, altitude: 9000 }
    const { link, ignored } = parseEarthLink(encodeEarthLink({ time: solstice, view }))
    expect(ignored).toEqual([])
    expect(link).toEqual({ time: Math.floor(solstice / 1000) * 1000, view })
  })

  it('treats a missing or now time as the reader’s current time', () => {
    expect(parseEarthLink('').link).toEqual({ time: 'now' })
    expect(parseEarthLink('?v=1&t=now').link).toEqual({ time: 'now' })
  })

  it('drops malformed fields and reports them', () => {
    for (const t of [
      'yesterday',
      '2026-12-21T12:00',
      '2026-12-21T12:00+01:00',
      '1800-01-01T00:00Z',
    ]) {
      expect(parseEarthLink(`t=${encodeURIComponent(t)}&at=1,2,3000`)).toEqual({
        link: { time: 'now', view: { latitude: 1, longitude: 2, altitude: 3000 } },
        ignored: ['t'],
      })
    }
    for (const at of ['1,2', '91,0,5000', '1,2,x', '1,2,3,4', 'NaN,0,5000', '1e3,0,5000']) {
      expect(parseEarthLink(`at=${at}`).ignored).toEqual(['at'])
    }
  })

  it('bounds altitude and wraps longitude', () => {
    expect(parseEarthLink('at=0,540,1').link.view).toEqual({
      latitude: 0,
      longitude: -180,
      altitude: MIN_ALTITUDE_KM,
    })
    expect(parseEarthLink('at=0,-190,999999').link.view?.altitude).toBe(MAX_ALTITUDE_KM)
  })

  it('ignores links from a newer schema rather than misreading them', () => {
    expect(parseEarthLink('v=2&t=2026-12-21T12:00:00Z&at=1,2,3000')).toEqual({
      link: { time: 'now' },
      ignored: ['v'],
    })
  })
})
