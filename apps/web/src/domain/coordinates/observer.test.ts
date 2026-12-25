import {
  Body,
  Equator,
  GeoVector,
  Horizon,
  KM_PER_AU,
  MakeTime,
  Observer as AstronomyObserver,
  RotateVector,
  Rotation_EQJ_EQD,
  SiderealTime,
} from 'astronomy-engine'
import { ecfToLookAngles } from 'satellite.js'
import { describe, expect, it } from 'vitest'
import { parseElements } from '../orbit/elements'
import fixture from '../orbit/iss.fixture.json'
import { stateAt } from '../orbit/orbit'
import { observerPosition, parseObserver, sightingOf, type Observer } from './observer'

const rad = Math.PI / 180
const at = (latitude: number, longitude: number, height = 0): Observer => ({
  latitude,
  longitude,
  height,
})
const sites = [
  ['Bratislava', at(48.1486, 17.1077, 180)],
  ['Santiago', at(-33.45, -70.67, 570)],
  ['Quito', at(-0.18, -78.47, 2850)],
  ['Fiji, by the antimeridian', at(-16.8, 179.99, 10)],
  ['Alert', at(82.5, -62.35, 30)],
  ['near the South Pole', at(-89.99, 45, 2835)],
] as const
const instants = ['2026-03-20T06:00:00Z', '2026-06-21T18:30:00Z', '2026-12-25T23:59:30Z']

/** Difference between two directions on the sky in degrees, so azimuth counts less high up. */
function separation(
  a: { azimuth: number; elevation: number },
  b: { azimuth: number; elevation: number },
) {
  const unit = ({ azimuth, elevation }: typeof a) => [
    Math.cos(elevation * rad) * Math.cos(azimuth * rad),
    Math.cos(elevation * rad) * Math.sin(azimuth * rad),
    Math.sin(elevation * rad),
  ]
  const [p, q] = [unit(a), unit(b)]
  return (2 * Math.asin(Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!) / 2)) / rad
}

describe('observerPosition', () => {
  it('matches the axes of the WGS84 ellipsoid', () => {
    const [x, y, z] = observerPosition(at(0, 90, 1000))
    expect(x).toBeCloseTo(0, 6)
    expect(y).toBeCloseTo(6379.137, 6)
    expect(z).toBeCloseTo(0, 6)
    expect(observerPosition(at(-90, 0))[2]).toBeCloseTo(-6356.752314, 5)
  })
})

describe('sightingOf', () => {
  it.each([
    ['north', 1, 0, 0],
    ['east', 0, 1, 90],
    ['south', -1, 0, 180],
    ['west', 0, -1, 270],
  ])('finds a point to the %s', (_, north, east, azimuth) => {
    const observer = at(48, 17)
    const target = observerPosition(at(48 + north * 0.01, 17 + east * 0.01))
    const sighting = sightingOf(observer, target)
    expect(Math.abs(((sighting.azimuth - azimuth + 540) % 360) - 180)).toBeLessThan(0.01)
    // Earth curves away below the horizontal plane.
    expect(sighting.elevation).toBeLessThan(0)
    expect(sighting.elevation).toBeGreaterThan(-0.01)
  })

  it.each(sites)('looks straight up and down from %s', (_, observer) => {
    const above = observerPosition({ ...observer, height: observer.height + 400_000 })
    const up = sightingOf(observer, above)
    expect(up.elevation).toBeCloseTo(90, 5)
    expect(up.distance).toBeCloseTo(400, 6)
    expect(
      sightingOf({ ...observer, height: 9000 }, observerPosition(observer)).elevation,
    ).toBeCloseTo(-90, 5)
  })

  it.each(sites)("agrees with Astronomy Engine's Moon and Sun from %s", (_, observer) => {
    const reference = new AstronomyObserver(observer.latitude, observer.longitude, observer.height)
    for (const text of instants) {
      const time = MakeTime(new Date(text))
      for (const body of [Body.Moon, Body.Sun]) {
        // The body's Earth-fixed position, turned by sidereal time.
        const v = RotateVector(Rotation_EQJ_EQD(time), GeoVector(body, time, true))
        const angle = SiderealTime(time) * 15 * rad
        const ours = sightingOf(observer, [
          (v.x * Math.cos(angle) + v.y * Math.sin(angle)) * KM_PER_AU,
          (v.y * Math.cos(angle) - v.x * Math.sin(angle)) * KM_PER_AU,
          v.z * KM_PER_AU,
        ])
        // Astronomy Engine's own route: topocentric equatorial, then horizontal, no refraction.
        const { ra, dec, dist } = Equator(body, time, reference, true, true)
        const { azimuth, altitude } = Horizon(time, reference, ra, dec)
        // The Moon is about 0.5° wide. 0.001° is 1/500 of that.
        expect(separation(ours, { azimuth, elevation: altitude })).toBeLessThan(0.001)
        expect(Math.abs(ours.distance / (dist * KM_PER_AU) - 1)).toBeLessThan(1e-5)
      }
    }
  })

  it.each(sites)("agrees with satellite.js's ISS from %s", (_, observer) => {
    const iss = parseElements(fixture.elements)
    for (let minutes = 0; minutes < 1440; minutes += 7) {
      const { position } = stateAt(iss, iss.epoch + minutes * 60_000)!
      const ours = sightingOf(observer, position)
      const reference = ecfToLookAngles(
        {
          latitude: observer.latitude * rad,
          longitude: observer.longitude * rad,
          height: observer.height / 1000,
        },
        { x: position[0], y: position[1], z: position[2] },
      )
      expect(
        separation(ours, {
          azimuth: reference.azimuth / rad,
          elevation: reference.elevation / rad,
        }),
      ).toBeLessThan(0.001)
      expect(ours.distance).toBeCloseTo(reference.rangeSat, 2)
      expect(ours.azimuth).toBeGreaterThanOrEqual(0)
      expect(ours.azimuth).toBeLessThan(360)
    }
  })

  it('changes with the observer at a fixed instant', () => {
    const iss = parseElements(fixture.elements)
    const { position, latitude, longitude } = stateAt(iss, iss.epoch)!
    expect(sightingOf(at(latitude, longitude), position).elevation).toBeCloseTo(90, 5)
    expect(sightingOf(at(-latitude, longitude - 180), position).elevation).toBeLessThan(-60)
  })

  it('gives finite angles for the observer itself', () => {
    const here = at(48, 17)
    expect(sightingOf(here, observerPosition(here))).toEqual({
      azimuth: 0,
      elevation: 0,
      distance: 0,
    })
  })
})

describe('parseObserver', () => {
  const text = (latitude: string, longitude: string, height = '0') => ({
    latitude,
    longitude,
    height,
  })

  it.each([
    [text('48.1486', '17.1077', '180'), at(48.1486, 17.1077, 180)],
    [text(' 48,1486 ', '−17,1', '-20.5'), at(48.1486, -17.1, -20.5)],
    [text('-90', '+180'), at(-90, 180)],
  ])('reads %j', (input, observer) => {
    expect(parseObserver(input)).toEqual({ observer })
  })

  it.each([
    [text('90.01', '17'), ['latitude']],
    [text('48', '-180.5'), ['longitude']],
    [text('48', '17', '12000'), ['height']],
    [text('', 'east', '1e3'), ['latitude', 'longitude', 'height']],
    [text('48 08', 'Infinity', '0x10'), ['latitude', 'longitude', 'height']],
  ])('names the unusable fields of %j', (input, invalid) => {
    expect(parseObserver(input)).toEqual({ invalid })
  })
})
