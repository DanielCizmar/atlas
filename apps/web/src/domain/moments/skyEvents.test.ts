import { describe, expect, it } from 'vitest'
import { MAX_UTC, MIN_UTC } from '../time/clock'
import { skyEvents, visibilityFrom, type SkyEventKind } from './skyEvents'

const minute = 60_000
const hour = 60 * minute
const day = 24 * hour
const utc = (text: string) => Date.parse(`${text}Z`)
const events = skyEvents(Date.UTC(2027, 0, 1), Date.UTC(2028, 0, 1))
const place = (latitude: number, longitude: number) => ({ latitude, longitude, height: 0 })
const find = (kind: SkyEventKind, near: string) =>
  events.find((event) => event.kind === kind && Math.abs(event.utc - utc(near)) < 2 * day)!

/** Every event of a kind matches one of the published ones and none is missing. */
function compare(
  kind: SkyEventKind,
  published: readonly (readonly [time: string, title: string])[],
  tolerance: number,
) {
  const found = events.filter((event) => event.kind === kind)
  expect(found.map(({ title }) => title)).toEqual(published.map(([, title]) => title))
  for (const [i, [time]] of published.entries())
    expect(Math.abs(found[i]!.utc - utc(time)), time).toBeLessThanOrEqual(tolerance)
}

describe('events of 2027 against published times', () => {
  // US Naval Observatory, https://aa.usno.navy.mil/api/seasons?year=2027
  it('has the equinoxes and solstices', () =>
    compare(
      'season',
      [
        ['2027-03-20T20:25', 'March equinox'],
        ['2027-06-21T14:11', 'June solstice'],
        ['2027-09-23T06:02', 'September equinox'],
        ['2027-12-22T02:42', 'December solstice'],
      ],
      1.5 * minute,
    ))

  // Everything below, unless noted: Fred Espenak's Sky Event Almanac for 2027,
  // http://www.astropixels.com/almanac/almanac21/almanac2027gmt.html
  it('has the eclipses', () => {
    compare(
      'solar-eclipse',
      [
        ['2027-02-06T16:00', 'Annular solar eclipse'],
        ['2027-08-02T10:07', 'Total solar eclipse'],
      ],
      1.5 * minute,
    )
    compare(
      'lunar-eclipse',
      [
        ['2027-02-20T23:13', 'Penumbral lunar eclipse'],
        ['2027-07-18T16:03', 'Penumbral lunar eclipse'],
        ['2027-08-17T07:14', 'Penumbral lunar eclipse'],
      ],
      1.5 * minute,
    )
  })

  it('has full Moons except where an eclipse takes their place', () =>
    compare(
      'full-moon',
      [
        '2027-01-22T12:17',
        '2027-03-22T10:44',
        '2027-04-20T22:27',
        '2027-05-20T10:59',
        '2027-06-19T00:44',
        '2027-09-15T23:04',
        '2027-10-15T13:47',
        '2027-11-14T03:26',
        '2027-12-13T16:09',
      ].map((time) => [time, 'Full Moon'] as const),
      1.5 * minute,
    ))

  // The almanac states these to 3 hours.
  it('has the oppositions', () =>
    compare(
      'opposition',
      [
        ['2027-02-11T00:00', 'Jupiter at opposition'],
        ['2027-02-19T15:00', 'Mars at opposition'],
        ['2027-10-18T00:00', 'Saturn at opposition'],
      ],
      3 * hour,
    ))

  // Rounded to the hour.
  it('has the greatest elongations', () => {
    compare(
      'elongation',
      [
        ['2027-01-03T19:00', 'Venus at greatest elongation'],
        ['2027-02-03T06:00', 'Mercury at greatest elongation'],
        ['2027-03-17T07:00', 'Mercury at greatest elongation'],
        ['2027-05-28T10:00', 'Mercury at greatest elongation'],
        ['2027-07-15T19:00', 'Mercury at greatest elongation'],
        ['2027-09-24T22:00', 'Mercury at greatest elongation'],
        ['2027-11-04T09:00', 'Mercury at greatest elongation'],
      ],
      1.5 * hour,
    )
    expect(find('elongation', '2027-02-03T06:00').about).toMatch(/18° .* west after sunset/)
    expect(find('elongation', '2027-03-17T07:00').about).toMatch(/28° .* east before sunrise/)
  })

  // The almanac gives equal right ascension, which is up to some hours from the closest approach.
  it('has close conjunctions', () => {
    compare(
      'conjunction',
      [
        ['2027-03-19T10:05', 'Moon close to Jupiter'],
        ['2027-04-15T15:01', 'Moon close to Jupiter'],
        ['2027-05-07T16:00', 'Venus and Saturn close together'],
        ['2027-11-25T01:00', 'Venus and Mars close together'],
        ['2027-11-30T13:20', 'Moon close to Venus'],
        ['2027-12-29T12:10', 'Moon close to Mars'],
      ],
      3 * hour,
    )
    expect(find('conjunction', '2027-05-07T16:00').about).toContain('0.6° apart')
    expect(find('conjunction', '2027-11-25T01:00').about).toContain('0.3° apart')
  })

  // Dates in the IMO 2027 Meteor Shower Calendar, Table 5. They are whole days in UT.
  it('has the meteor showers', () => {
    const showers = events.filter(({ kind }) => kind === 'meteor-shower')
    expect(
      showers.map(({ utc, title }) => [
        new Date(utc).toISOString().slice(5, 10),
        title.replace(' meteor shower', ''),
      ]),
    ).toEqual([
      ['01-04', 'Quadrantids'],
      ['04-23', 'Lyrids'],
      ['05-06', 'Eta Aquariids'],
      ['07-31', 'Southern Delta Aquariids'],
      ['08-13', 'Perseids'],
      ['10-09', 'Draconids'],
      ['10-22', 'Orionids'],
      ['11-06', 'Southern Taurids'],
      ['11-13', 'Northern Taurids'],
      ['11-18', 'Leonids'],
      ['12-14', 'Geminids'],
      ['12-23', 'Ursids'],
    ])
    // The same calendar expects the Lyrids at 01h40m and the Geminids at about 20h UT.
    expect(Math.abs(showers[1]!.utc - utc('2027-04-23T01:40'))).toBeLessThan(0.5 * hour)
    expect(Math.abs(showers[10]!.utc - utc('2027-12-14T20:00'))).toBeLessThan(hour)
  })
})

describe('eclipse details', () => {
  const total = find('solar-eclipse', '2027-08-02T10:07')

  // NASA: 6m23s near 25.5° N 33.2° E, and a ring of 7m51s in February.
  it('knows how long and where a solar eclipse is greatest', () => {
    expect(total.place!.latitude).toBeCloseTo(25.5, 1)
    expect(total.place!.longitude).toBeCloseTo(33.2, 1)
    const seconds = (about: string) => {
      const [, m, s] = /(\d+) min (\d+) s/.exec(about)!
      return Number(m) * 60 + Number(s)
    }
    expect(Math.abs(seconds(total.about) - 383)).toBeLessThanOrEqual(3)
    const ring = find('solar-eclipse', '2027-02-06T16:00')
    expect(Math.abs(seconds(ring.about) - 471)).toBeLessThanOrEqual(3)
    expect(total.start).toBeLessThan(total.utc - 2 * hour)
    expect(total.end).toBeGreaterThan(total.utc + 2 * hour)
  })

  // Published: total in Tarifa from 10:45:05 to 10:49:44 CEST, and 86% covered in Madrid.
  it('tells what a place sees of a solar eclipse', () => {
    const tarifa = visibilityFrom(total, place(36.01, -5.6))!
    expect(tarifa.text).toBe('Total from your place.')
    expect(tarifa.utc).toBeGreaterThan(utc('2027-08-02T08:45:00'))
    expect(tarifa.utc).toBeLessThan(utc('2027-08-02T08:50:00'))
    const madrid = visibilityFrom(total, place(40.417, -3.703))!
    expect(Number(/(\d+)%/.exec(madrid.text)![1])).toBeCloseTo(86, -0.5)
    expect(visibilityFrom(total, place(-33.9, 151.2))).toMatchObject({ visible: false })
    expect(visibilityFrom(total, place(40.7, -74))).toMatchObject({ visible: false })
  })

  it('tells whether the Moon is up during a lunar eclipse', () => {
    // NASA: 20 February 2027 is seen from Europe and Africa, 17 August from the Pacific and Americas.
    const february = find('lunar-eclipse', '2027-02-20T23:13')
    const august = find('lunar-eclipse', '2027-08-17T07:14')
    expect(visibilityFrom(february, place(48, 17))!.text).toContain('whole eclipse')
    expect(visibilityFrom(august, place(48, 17))!.visible).toBe(false)
    expect(visibilityFrom(august, place(21, -157))!.visible).toBe(true)
  })

  // NASA: total on 31 December 2028 with 1h11m of totality, partial on 12 January 2028, and a
  // partial solar eclipse of magnitude 0.871 on 14 January 2029.
  it('describes the other types', () => {
    const later = skyEvents(Date.UTC(2028, 0, 1), Date.UTC(2029, 1, 1))
    const titles = later.filter(({ kind }) => kind.endsWith('eclipse')).map(({ title }) => title)
    expect(titles).toEqual([
      'Partial lunar eclipse',
      'Annular solar eclipse',
      'Partial lunar eclipse',
      'Total solar eclipse',
      'Total lunar eclipse',
      'Partial solar eclipse',
    ])
    expect(later.find(({ title }) => title === 'Total lunar eclipse')!.about).toMatch(/7[12] min/)
    const partial = later.find(({ title }) => title === 'Partial solar eclipse')!
    expect(partial.place!.latitude).toBeGreaterThan(50)
    expect(partial.about).toMatch(/up to 8\d%/)
  })
})

describe('visibilityFrom', () => {
  it('follows the height of a radiant and the length of the night', () => {
    const ursids = find('meteor-shower', '2027-12-23T04:00')
    expect(visibilityFrom(ursids, place(60, 0))!.visible).toBe(true)
    expect(visibilityFrom(ursids, place(-60, 0))!.visible).toBe(false)
    const perseids = find('meteor-shower', '2027-08-13T08:00')
    expect(visibilityFrom(perseids, place(75, 0))!.text).toContain('does not get dark')
  })

  it('gives a time when the planet is up in the dark', () => {
    const { visible, utc } = visibilityFrom(find('opposition', '2027-02-19T15:00'), place(48, 17))!
    expect(visible).toBe(true)
    // Mars at opposition culminates around local midnight, which is about 23 UTC here.
    expect(new Date(utc!).getUTCHours()).toBeGreaterThanOrEqual(22)
    expect(visibilityFrom(find('season', '2027-03-20T20:00'), place(48, 17))).toBeUndefined()
  })
})

describe('ranges', () => {
  it('finds the same events when the time is cut anywhere', () => {
    const [from, to] = [Date.UTC(2027, 0, 1), Date.UTC(2028, 0, 1)]
    for (const cut of [events[7]!.utc, events[20]!.utc + 1, from + 100.4 * day]) {
      const parts = [...skyEvents(from, cut), ...skyEvents(cut, to)]
      const unique = new Set(parts.map(({ title, utc }) => `${title} ${Math.round(utc / hour)}`))
      expect(unique.size).toBe(events.length)
    }
  })

  it('keeps an eclipse until it ends, and includes the start but not the end of a range', () => {
    const { start, utc: peak, end } = find('solar-eclipse', '2027-08-02T10:07')
    expect(skyEvents(peak + minute, peak + hour).map(({ title }) => title)).toEqual([
      'Total solar eclipse',
    ])
    expect(skyEvents(end + minute, end + hour)).toEqual([])
    expect(skyEvents(start - hour, start - minute)).toEqual([])
    expect(skyEvents(peak, peak)).toEqual([])
  })

  it('is sorted and stops at the years that the clock supports', () => {
    const starts = events.map(({ start }) => start)
    expect(starts).toEqual([...starts].sort((a, b) => a - b))
    expect(skyEvents(MIN_UTC - 90 * day, MIN_UTC)).toEqual([])
    for (const { start } of skyEvents(MAX_UTC - 40 * day, MAX_UTC + 90 * day))
      expect(start).toBeLessThan(MAX_UTC)
  })
})
