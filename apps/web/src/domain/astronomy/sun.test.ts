import { describe, expect, it } from 'vitest'
import {
  blendDirections,
  nextMorning,
  subsolarPoint,
  sunDirection,
  sunHeight,
  type Direction,
} from './sun'

const rad = Math.PI / 180

/** NOAA solar calculator equations (Meeus, low precision), an independent reference. */
function noaaSubsolar(utc: number) {
  const T = (utc / 86_400_000 + 2_440_587.5 - 2_451_545) / 36_525
  const L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T)
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T)
  const C =
    Math.sin(M * rad) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    Math.sin(2 * M * rad) * (0.019993 - 0.000101 * T) +
    Math.sin(3 * M * rad) * 0.000289
  const omega = 125.04 - 1934.136 * T
  const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega * rad)
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60
  const eps = eps0 + 0.00256 * Math.cos(omega * rad)
  const dec = Math.asin(Math.sin(eps * rad) * Math.sin(lambda * rad)) / rad
  const y = Math.tan((eps / 2) * rad) ** 2
  const eot =
    (4 / rad) *
    (y * Math.sin(2 * L0 * rad) -
      2 * e * Math.sin(M * rad) +
      4 * e * y * Math.sin(M * rad) * Math.cos(2 * L0 * rad) -
      0.5 * y * y * Math.sin(4 * L0 * rad) -
      1.25 * e * e * Math.sin(2 * M * rad))
  const hours = (utc % 86_400_000) / 3_600_000
  const longitude = ((((-15 * (hours - 12 + eot / 60) + 180) % 360) + 360) % 360) - 180
  return { latitude: dec, longitude }
}

const angleBetween = (a: number, b: number) => Math.abs(((((a - b + 180) % 360) + 360) % 360) - 180)

describe('subsolarPoint', () => {
  it('sits on the equator at the March 2026 equinox', () => {
    expect(Math.abs(subsolarPoint(Date.UTC(2026, 2, 20, 14, 46)).latitude)).toBeLessThan(0.02)
  })

  it('reaches the tropics at both 2026 solstices', () => {
    const june = subsolarPoint(Date.UTC(2026, 5, 21, 8, 24)).latitude
    const december = subsolarPoint(Date.UTC(2026, 11, 21, 20, 50)).latitude
    expect(Math.abs(june - 23.437)).toBeLessThan(0.01)
    expect(Math.abs(december + 23.437)).toBeLessThan(0.01)
  })

  it('agrees with the NOAA equations across a year', () => {
    for (let day = 0; day < 365; day += 7) {
      const utc = Date.UTC(2026, 0, 1, (day * 5) % 24, 17) + day * 86_400_000
      const ours = subsolarPoint(utc)
      const reference = noaaSubsolar(utc)
      expect(Math.abs(ours.latitude - reference.latitude)).toBeLessThan(0.02)
      expect(angleBetween(ours.longitude, reference.longitude)).toBeLessThan(0.05)
    }
  })

  it('moves 180 degrees of longitude in 12 hours', () => {
    const a = subsolarPoint(Date.UTC(2026, 11, 21, 6))
    const b = subsolarPoint(Date.UTC(2026, 11, 21, 18))
    expect(angleBetween(a.longitude, b.longitude)).toBeGreaterThan(179.9)
  })
})

describe('sunDirection', () => {
  it('is a unit vector towards the subsolar point', () => {
    const utc = Date.UTC(2026, 5, 21, 12)
    const [x, y, z] = sunDirection(utc)
    const { latitude, longitude } = subsolarPoint(utc)
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 12)
    expect(Math.asin(z) / rad).toBeCloseTo(latitude, 9)
    expect(Math.atan2(y, x) / rad).toBeCloseTo(longitude, 9)
  })
})

describe('blendDirections', () => {
  const x: Direction = [1, 0, 0]
  const y: Direction = [0, 1, 0]

  it('returns the endpoints and stays on the unit sphere', () => {
    expect(blendDirections(x, y, 0)).toEqual(x)
    expect(blendDirections(x, y, 1)).toEqual(y)
    const mid = blendDirections(x, y, 0.5)
    expect(Math.hypot(...mid)).toBeCloseTo(1, 12)
    expect(mid[0]).toBeCloseTo(Math.SQRT1_2, 12)
  })

  it('turns smoothly between opposite directions', () => {
    const steps = Array.from({ length: 11 }, (_, i) => blendDirections(x, [-1, 0, 0], i / 10))
    for (const step of steps) expect(Math.hypot(...step)).toBeCloseTo(1, 12)
    expect(steps[5]?.[2]).toBeCloseTo(1, 12)
    expect(steps[10]).toEqual([-1, 0, 0])
  })
})

describe('daylight at a place', () => {
  const utc = Date.UTC(2026, 11, 21, 20)

  it('is highest below the Sun and lowest on the far side', () => {
    const { latitude, longitude } = subsolarPoint(utc)
    expect(sunHeight(utc, latitude, longitude)).toBeCloseTo(1, 9)
    expect(sunHeight(utc, -latitude, longitude + 180)).toBeCloseTo(-1, 9)
  })

  it('finds the next morning within a day', () => {
    for (const longitude of [-122.5, -0.1, 78, 151.2]) {
      const morning = nextMorning(utc, longitude)
      expect(morning).toBeGreaterThanOrEqual(utc)
      expect(morning - utc).toBeLessThan(86_400_000)
      const away = subsolarPoint(morning).longitude - longitude
      expect((away + 360) % 360).toBeCloseTo(30, 0)
      // High enough even in the northern winter.
      expect(sunHeight(morning, 51.2, longitude)).toBeGreaterThan(0.1)
    }
  })
})
