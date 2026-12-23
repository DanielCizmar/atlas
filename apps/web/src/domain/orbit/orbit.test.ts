import {
  MakeTime,
  RotateVector,
  Rotation_EQJ_EQD,
  SiderealTime,
  Vector,
  type AstroTime,
} from 'astronomy-engine'
import { describe, expect, it } from 'vitest'
import { parseElements } from './elements'
// CelesTrak GP record from 22 December 2026, and rows of NASA/JSC's own ISS trajectory created on
// 18 December 2026: UTC, position in km and velocity in km/s, EME2000.
import fixture from './iss.fixture.json'
import { groundTrack, isUsable, orbitPath, stateAt, USABLE_MS } from './orbit'

const iss = parseElements(fixture.elements)
const rad = Math.PI / 180
const distance = (a: readonly number[], b: readonly number[]) =>
  Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!)

/** EME2000 to Earth-fixed with Astronomy Engine, independent of satellite.js. */
function earthFixed(time: AstroTime, x: number, y: number, z: number) {
  const v = RotateVector(Rotation_EQJ_EQD(time), new Vector(x, y, z, time))
  const angle = SiderealTime(time) * 15 * rad
  return [
    v.x * Math.cos(angle) + v.y * Math.sin(angle),
    v.y * Math.cos(angle) - v.x * Math.sin(angle),
    v.z,
  ]
}

/** WGS84 geodetic degrees and kilometres to Earth-fixed, from the ellipsoid's definition. */
function fromGeodetic(latitude: number, longitude: number, height: number) {
  const a = 6378.137
  const e2 = 0.00669437999014
  const [lat, lon] = [latitude * rad, longitude * rad]
  const n = a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2)
  return [
    (n + height) * Math.cos(lat) * Math.cos(lon),
    (n + height) * Math.cos(lat) * Math.sin(lon),
    (n * (1 - e2) + height) * Math.sin(lat),
  ]
}

describe('parseElements', () => {
  it('reads the epoch, ID and period', () => {
    expect(iss.id).toBe('satellite:25544')
    expect(iss.name).toBe('ISS (ZARYA)')
    expect(new Date(iss.epoch).toISOString()).toBe('2026-12-22T09:56:42.432Z')
    expect(iss.period / 60_000).toBeCloseTo(92.906, 2)
  })

  it('accepts numbers as strings and catalogue numbers beyond five digits', () => {
    const text = Object.fromEntries(
      Object.entries(fixture.elements).map(([key, value]) => [key, String(value)]),
    )
    const parsed = parseElements({ ...text, NORAD_CAT_ID: '270001' })
    expect(parsed.id).toBe('satellite:270001')
    expect(stateAt(parsed, iss.epoch)).toEqual(stateAt(iss, iss.epoch))
  })

  it.each([
    ['EPOCH', '2026-13-40T00:00:00'],
    ['EPOCH', '22 Dec 2026'],
    ['NORAD_CAT_ID', 0],
    ['MEAN_MOTION', 0],
    ['MEAN_MOTION', ''],
    ['ECCENTRICITY', 1],
    ['INCLINATION', 181],
    ['RA_OF_ASC_NODE', -1],
    ['MEAN_ANOMALY', null],
    ['BSTAR', 'high'],
    ['REF_FRAME', 'EME2000'],
    ['TIME_SYSTEM', 'TAI'],
    ['MEAN_ELEMENT_THEORY', 'SGP4-XP'],
  ])('rejects %s = %j', (key, value) => {
    expect(() => parseElements({ ...fixture.elements, [key]: value })).toThrow(key)
  })

  it('rejects missing fields and values that are not records', () => {
    expect(() => parseElements({ ...fixture.elements, INCLINATION: undefined })).toThrow()
    expect(() => parseElements(null)).toThrow()
    expect(() => parseElements('ISS')).toThrow()
  })
})

describe('stateAt', () => {
  it("agrees with NASA's own trajectory for a week after the epoch and four days before", () => {
    expect(fixture.reference.length).toBeGreaterThan(20)
    for (const [text, x, y, z, vx, vy, vz] of fixture.reference as [string, ...number[]][]) {
      const utc = Date.parse(text)
      const reference = earthFixed(MakeTime(new Date(utc)), x!, y!, z!)
      const ours = stateAt(iss, utc)!
      // 25 km along the track is about 3 s of flight. Height and speed are much closer.
      expect(distance(ours.position, reference)).toBeLessThan(25)
      expect(Math.abs(Math.hypot(...ours.position) - Math.hypot(...reference))).toBeLessThan(0.5)
      expect(Math.abs(ours.speed - Math.hypot(vx!, vy!, vz!))).toBeLessThan(0.002)
    }
  })

  it('gives WGS84 angles and height for the same point as the position', () => {
    for (let minutes = 0; minutes < 93; minutes += 7) {
      const s = stateAt(iss, iss.epoch + minutes * 60_000)!
      expect(distance(s.position, fromGeodetic(s.latitude, s.longitude, s.altitude))).toBeLessThan(
        0.001,
      )
      expect(s.altitude).toBeGreaterThan(400)
      expect(s.altitude).toBeLessThan(450)
      expect(Math.abs(s.latitude)).toBeLessThan(52)
    }
  })

  it('gives the velocity along Earth-fixed axes', () => {
    const at = iss.epoch + 3_600_000
    const { position, velocity, speed } = stateAt(iss, at)!
    const before = stateAt(iss, at - 1000)!.position
    const after = stateAt(iss, at + 1000)!.position
    // Movement over the turning Earth, plus the turn itself.
    const turn = 7.292115e-5
    const expected = [
      (after[0] - before[0]) / 2 - turn * position[1],
      (after[1] - before[1]) / 2 + turn * position[0],
      (after[2] - before[2]) / 2,
    ]
    expect(distance(velocity, expected)).toBeLessThan(0.01)
    expect(Math.hypot(...velocity)).toBeCloseTo(speed, 9)
  })

  it('stops at the edges of the usable window', () => {
    for (const side of [-1, 1]) {
      expect(isUsable(iss, iss.epoch + side * USABLE_MS)).toBe(true)
      expect(stateAt(iss, iss.epoch + side * USABLE_MS)).toBeDefined()
      expect(stateAt(iss, iss.epoch + side * (USABLE_MS + 1))).toBeUndefined()
    }
    expect(stateAt(iss, NaN)).toBeUndefined()
  })

  it('reports a decayed orbit as unavailable', () => {
    const falling = parseElements({ ...fixture.elements, MEAN_MOTION: 16.4, BSTAR: 0.5 })
    expect(stateAt(falling, falling.epoch + USABLE_MS)).toBeUndefined()
  })
})

describe('orbitPath', () => {
  it('passes through the satellite and nearly closes', () => {
    const utc = iss.epoch + 3_600_000
    const path = orbitPath(iss, utc, 180)
    expect(path).toHaveLength(181)
    expect(distance(path[90]!, stateAt(iss, utc)!.position)).toBeLessThan(0.001)
    expect(distance(path[0]!, path[180]!)).toBeLessThan(100)
  })

  it('is empty outside the usable window', () => {
    expect(orbitPath(iss, iss.epoch + 2 * USABLE_MS)).toEqual([])
  })
})

describe('groundTrack', () => {
  const day = groundTrack(iss, iss.epoch, iss.epoch + 86_400_000, 1440)

  it('splits at the antimeridian without a jump or a gap', () => {
    // 15.5 revolutions, minus one because Earth turns the other way.
    expect(day.length).toBeGreaterThanOrEqual(15)
    expect(day.length).toBeLessThanOrEqual(16)
    for (const [i, line] of day.entries()) {
      for (let j = 1; j < line.length; j++)
        expect(Math.abs(line[j]![0] - line[j - 1]![0])).toBeLessThan(10)
      const next = day[i + 1]
      if (!next) continue
      expect(line.at(-1)![0]).toBe(180)
      expect(next[0]![0]).toBe(-180)
      expect(next[0]![1]).toBe(line.at(-1)![1])
    }
  })

  it('starts below the satellite', () => {
    const { longitude, latitude } = stateAt(iss, iss.epoch)!
    expect(day[0]![0]).toEqual([longitude, latitude])
  })

  it('covers only the usable part of a range', () => {
    const end = iss.epoch + USABLE_MS
    const track = groundTrack(iss, end - 600_000, end + 600_000, 20)
    expect(track.flat().length).toBeGreaterThanOrEqual(11)
    expect(track.flat().length).toBeLessThan(15)
    expect(groundTrack(iss, end + 1000, end + 600_000)).toEqual([])
  })
})
