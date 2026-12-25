import { describe, expect, it } from 'vitest'
import { MAX_UTC, MIN_UTC } from '../time/clock'
import { moonAt } from './moon'
// Retrieved on 25 December 2026. Positions: JPL Horizons, topocentric, airless, degrees, percent
// lit, diameter in arcseconds and kilometres. Phases: US Naval Observatory, to the minute.
import fixture from './moon.fixture.json'

const rad = Math.PI / 180
const here = { latitude: 0, longitude: 0, height: 0 }

describe('moonAt', () => {
  it.each(fixture.positions)(
    'agrees with JPL Horizons at $utc from latitude $observer.latitude',
    (reference) => {
      const moon = moonAt(reference.observer, Date.parse(reference.utc))!
      const elevation = moon.elevation - reference.elevation
      const across =
        (((moon.azimuth - reference.azimuth + 540) % 360) - 180) *
        Math.cos(reference.elevation * rad)
      // UTC stands in for UT1 (under 0.9 s, 0.004° of Earth's turn), and Earth's future rotation
      // is a forecast. The Moon is about 0.5° wide.
      expect(Math.hypot(elevation, across)).toBeLessThan(0.01)
      // The lunar theory is good to about 50 km, which changes the disk by 0.2 arcseconds.
      expect(Math.abs(moon.distance - reference.distance)).toBeLessThan(60)
      expect(Math.abs(moon.angularRadius * 7200 - reference.diameter)).toBeLessThan(0.5)
      expect(Math.abs(moon.illuminated * 100 - reference.illuminated)).toBeLessThan(0.02)
    },
  )

  it('reaches every phase of 2026 within a minute of the almanac', () => {
    expect(fixture.phases).toHaveLength(50)
    for (const [text, phase] of fixture.phases as [string, number][]) {
      const utc = Date.parse(text)
      const ahead = (at: number) => ((moonAt(here, at)!.phase - phase + 540) % 360) - 180
      expect(ahead(utc - 60_000)).toBeLessThan(0)
      expect(ahead(utc + 60_000)).toBeGreaterThan(0)
    }
  })

  it('shifts with the observer while the phase stays', () => {
    const utc = Date.UTC(2026, 11, 24, 1, 28)
    const below = moonAt(here, utc)!
    const far = moonAt({ ...here, longitude: 180 }, utc)!
    expect(far.elevation * below.elevation).toBeLessThan(0)
    expect(Math.abs(far.distance - below.distance)).toBeGreaterThan(1000)
    expect(far.phase).toBe(below.phase)
  })

  it('covers exactly the range of the clock', () => {
    expect(moonAt(here, MIN_UTC)).toBeDefined()
    expect(moonAt(here, MAX_UTC)).toBeDefined()
    for (const utc of [MIN_UTC - 1, MAX_UTC + 1, NaN]) expect(moonAt(here, utc)).toBeUndefined()
  })
})
