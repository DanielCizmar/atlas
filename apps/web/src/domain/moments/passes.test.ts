import { describe, expect, it } from 'vitest'
import { parseElements } from '../orbit/elements'
import iss from '../orbit/iss.fixture.json'
import { USABLE_MS } from '../orbit/orbit'
// Skyfield with the JPL DE421 ephemeris and the same ISS elements, three days from the epoch:
// UTC, azimuth and elevation in degrees at rise, culmination and set, and the closest approach to
// the Moon's centre found in steps of 0.1 s. Neither uses refraction.
import fixture from './passes.fixture.json'
import { findPasses, rankByMoon, separationOf } from './passes'
import transit from './transit.fixture.json'
// Skyfield with DE421 and the same elements, sampled every 0.5 s: when the ISS is at least 10° up,
// the Sun at least 6° down and the ISS in sunlight. `ellipsoid` tests the line to the Sun against
// WGS84 and adds the highest point. `sphere` is Skyfield's own is_sunlit, with a spherical Earth.
// `sun` is the Sun's elevation halfway through and `lit` the share of the pass in sunlight.
import seen from './visible.fixture.json'

const elements = parseElements(iss.elements)
const { epoch } = elements
const day = 86_400_000
type Reference = {
  points: [string, number, number][]
  moon: [string, number] | null
}
const greenwich = fixture.sites[0]!.observer

describe('findPasses', () => {
  it.each(fixture.sites)(
    'agrees with Skyfield from latitude $observer.latitude',
    ({ observer, passes }) => {
      const ours = findPasses(elements, observer, epoch, epoch + 3 * day)
      expect(ours).toHaveLength(passes.length)
      for (const [i, reference] of (passes as Reference[]).entries()) {
        const { rise, culmination, set, duration, moon } = ours[i]!
        for (const [j, point] of [rise, culmination, set].entries()) {
          const [utc, azimuth, elevation] = reference.points[j]!
          expect(Math.abs(point.utc - Date.parse(utc))).toBeLessThan(300)
          expect(separationOf(point, { azimuth, elevation })).toBeLessThan(0.1)
        }
        expect(duration).toBe(set.utc - rise.utc)
        expect(Boolean(moon)).toBe(Boolean(reference.moon))
        if (moon && reference.moon)
          expect(Math.abs(moon.separation - reference.moon[1])).toBeLessThan(0.05)
      }
    },
  )

  it('tells a crossing, a grazing approach and a missed disk apart', () => {
    const found = (fixture.transits as { observer: typeof greenwich; passes: Reference[] }[]).map(
      ({ observer, passes }) => {
        const [utc, separation] = passes[0]!.moon!
        const at = Date.parse(utc)
        const moon = findPasses(elements, observer, at - 60_000, at + 60_000)[0]!.moon!
        expect(Math.abs(moon.utc - at)).toBeLessThan(300)
        // About 1/15 of the Moon's radius.
        expect(Math.abs(moon.separation - separation)).toBeLessThan(0.02)
        return moon
      },
    )
    const crossing = found[0]!
    expect(crossing.separation).toBeLessThan(crossing.moonRadius / 10)
    expect(crossing.kind).toBe('possible-transit')
    // Its centre passes at the very edge of the disk, so nobody can tell.
    const grazing = found[4]!
    expect(Math.abs(grazing.separation - grazing.moonRadius)).toBeLessThan(grazing.uncertainty)
    expect(grazing.kind).toBe('possible-transit')
    const miss = found[5]!
    expect(miss.separation - miss.uncertainty).toBeGreaterThan(miss.moonRadius)
    expect(miss.kind).toBe('close')
  })

  it('includes a pass in progress and excludes one that starts later', () => {
    const [first, second] = findPasses(elements, greenwich, epoch, epoch + day)
    const during = findPasses(elements, greenwich, first!.culmination.utc, second!.rise.utc - 1000)
    expect(during).toHaveLength(1)
    expect(Math.abs(during[0]!.rise.utc - first!.rise.utc)).toBeLessThan(50)
  })

  it('finds nothing in empty, reversed and unusable ranges', () => {
    const [first, second] = findPasses(elements, greenwich, epoch, epoch + day)
    const gap = [first!.set.utc + 1000, second!.rise.utc - 1000] as const
    expect(findPasses(elements, greenwich, ...gap)).toEqual([])
    expect(findPasses(elements, greenwich, epoch + day, epoch)).toEqual([])
    const end = epoch + USABLE_MS
    expect(findPasses(elements, greenwich, end + day, end + 3 * day)).toEqual([])
    // The ISS stays below the horizon close to the poles.
    const pole = { latitude: 90, longitude: 0, height: 0 }
    expect(findPasses(elements, pole, epoch, epoch + day)).toEqual([])
  })

  it('never predicts beyond the usable days', () => {
    const passes = findPasses(elements, greenwich, epoch - 30 * day, epoch + 30 * day)
    expect(passes.length).toBeGreaterThan(60)
    expect(passes[0]!.rise.utc).toBeGreaterThanOrEqual(epoch - USABLE_MS)
    expect(passes.at(-1)!.set.utc).toBeLessThanOrEqual(epoch + USABLE_MS)
    const [near, far] = [passes.find(({ rise }) => rise.utc > epoch)!, passes.at(-1)!]
    expect(far.uncertainty).toBeGreaterThan(near.uncertainty * 2)
  })

  it('moves with new elements and carries their epoch', () => {
    // Two hours later, a slightly different orbit.
    const { EPOCH, MEAN_ANOMALY, MEAN_MOTION } = iss.elements
    const turned = (Number(MEAN_ANOMALY) + (Number(MEAN_MOTION) * 360 * 7200) / 86_400 + 1) % 360
    const newer = parseElements({
      ...iss.elements,
      EPOCH: new Date(Date.parse(EPOCH + 'Z') + 7_200_000).toISOString().slice(0, -1),
      MEAN_ANOMALY: turned,
    })
    const from = epoch + day
    const before = findPasses(elements, greenwich, from, from + day)[0]!
    const after = findPasses(newer, greenwich, from, from + day)[0]!
    expect(before.epoch).toBe(epoch)
    expect(after.epoch).toBe(newer.epoch)
    const shift = Math.abs(after.culmination.utc - before.culmination.utc)
    expect(shift).toBeGreaterThan(1000)
    expect(shift).toBeLessThan(120_000)
  })
})

it('finds a transit of the Moon that was filmed', () => {
  const elements = parseElements(transit.elements)
  const from = Date.parse('2003-11-08T00:00:00Z')
  const at = (place: { latitude: number; longitude: number }) =>
    rankByMoon(findPasses(elements, { ...place, height: 0 }, from, from + day))[0]!
  const { moon } = at(transit.camera)
  expect(moon!.kind).toBe('possible-transit')
  expect(moon!.separation).toBeLessThan(moon!.moonRadius)
  expect(new Date(moon!.utc).toISOString()).toContain('2003-11-08T08:16')
  // Closer to the line that the alert gave, the ISS crosses closer to the middle of the Moon.
  expect(at(transit.centreLine).moon!.separation).toBeLessThan(moon!.separation)
  // The camera's owner had to leave home to see it.
  expect(at(transit.home).moon!.kind).toBe('close')
})

it('ranks passes by distance from the Moon and leaves out those without it', () => {
  const passes = findPasses(elements, greenwich, epoch, epoch + 3 * day)
  const ranked = rankByMoon(passes)
  expect(ranked).toHaveLength(passes.filter(({ moon }) => moon).length)
  expect(ranked.length).toBeLessThan(passes.length)
  const separations = ranked.map(({ moon }) => moon!.separation)
  expect(separations).toEqual([...separations].sort((a, b) => a - b))
})

describe('visible part of a pass', () => {
  type Span = [start: string, end: string, highest: string, azimuth: number, elevation: number]
  const reference = seen.flatMap(({ observer, passes }) =>
    passes.map((pass) => ({
      ...pass,
      ellipsoid: pass.ellipsoid as Span | null,
      sphere: pass.sphere as [string, string] | null,
      observer,
    })),
  )
  const ours = ({ observer, rise }: (typeof reference)[number]) => {
    const at = Date.parse(rise)
    return findPasses(elements, observer, at, at + 60_000)[0]!
  }
  const off = (utc: number, expected: string) => Math.abs(utc - Date.parse(expected))

  it('agrees with Skyfield for every pass', () => {
    for (const pass of reference) {
      const { visible } = ours(pass)
      expect(Boolean(visible), pass.rise).toBe(Boolean(pass.ellipsoid))
      if (!visible || !pass.ellipsoid) continue
      const [start, end, highest, azimuth, elevation] = pass.ellipsoid
      expect(off(visible.start, start), pass.rise).toBeLessThan(1500)
      expect(off(visible.end, end), pass.rise).toBeLessThan(1500)
      // Close to its peak the elevation hardly changes, so the time says less than the place.
      expect(off(visible.highest.utc, highest), pass.rise).toBeLessThan(2000)
      expect(separationOf(visible.highest, { azimuth, elevation }), pass.rise).toBeLessThan(0.8)
      // A round Earth has a wider shadow at these latitudes.
      expect(off(visible.start, pass.sphere![0]), pass.rise).toBeLessThan(6000)
      expect(off(visible.end, pass.sphere![1]), pass.rise).toBeLessThan(6000)
    }
  })

  it('covers a fade into shadow, daylight and a pass in the dark', () => {
    const find = (test: (pass: (typeof reference)[number]) => boolean) => {
      const pass = reference.find(test)
      expect(pass).toBeDefined()
      return ours(pass!)
    }
    // Evening: visible until the shadow takes it, well above the 10° limit.
    const evening = find(
      ({ observer, lit, ellipsoid }) => observer.latitude === -35 && lit < 0.5 && !!ellipsoid,
    )
    const fading = evening.visible!
    expect(fading.end).toBeLessThan(evening.set.utc - 60_000)
    expect(find(({ sun, lit }) => sun > 10 && lit === 1).visible).toBeNull()
    expect(find(({ sun, lit }) => sun < -40 && lit === 0).visible).toBeNull()
  })

  it('waits for the sky to get dark in a southern summer', () => {
    // In sunlight and above 10° for longer, but twilight ends only during the pass.
    const { visible, rise } = ours(
      reference.find(({ observer, ellipsoid }) => observer.latitude === -52 && !!ellipsoid)!,
    )
    expect(visible!.start - rise.utc).toBeGreaterThan(240_000)
  })
})
