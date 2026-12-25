import { describe, expect, it } from 'vitest'
import almanac from '../astronomy/moon.fixture.json'
import { parseElements } from '../orbit/elements'
import iss from '../orbit/iss.fixture.json'
import { MAX_UTC, MIN_UTC } from '../time/clock'
import { fullMoons, mergeEvents } from './calendar'
import { findPasses } from './passes'
import { skyEvents } from './skyEvents'

const day = 86_400_000
const year = [Date.UTC(2026, 0, 1), Date.UTC(2027, 0, 1)] as const

describe('fullMoons', () => {
  it('agrees with the US Naval Observatory for 2026', () => {
    const expected = (almanac.phases as [string, number][])
      .filter(([, phase]) => phase === 180)
      .map(([utc]) => Date.parse(utc))
    const found = fullMoons(...year)
    expect(found).toHaveLength(expected.length)
    // The almanac is rounded to the minute.
    for (const [i, utc] of expected.entries())
      expect(Math.abs(found[i]! - utc)).toBeLessThan(60_000)
  })

  it('includes the start of a range and excludes its end', () => {
    const [full] = fullMoons(...year)
    expect(fullMoons(full!, full! + day)).toEqual([full])
    expect(fullMoons(full! - day, full!)).toEqual([])
    expect(fullMoons(full!, full!)).toEqual([])
  })

  it('finds each one once in ranges that touch or overlap', () => {
    const all = fullMoons(...year)
    for (const cut of [all[3]!, all[3]! + 1, all[3]! - 1, year[0] + 100.5 * day])
      expect([...fullMoons(year[0], cut), ...fullMoons(cut, year[1])]).toEqual(all)
    expect(fullMoons(year[0] - day, year[1])).toEqual(all)
  })

  it('stops at the years that the clock supports', () => {
    expect(fullMoons(MIN_UTC - 90 * day, MIN_UTC)).toEqual([])
    for (const utc of fullMoons(MAX_UTC - 40 * day, MAX_UTC + 90 * day))
      expect(utc).toBeLessThan(MAX_UTC)
  })
})

it('merges passes and events by time, also when one of them is missing', () => {
  const elements = parseElements(iss.elements)
  const observer = { latitude: 51.4779, longitude: 0, height: 50 }
  const range = [elements.epoch, elements.epoch + 3 * day] as const
  const passes = findPasses(elements, observer, ...range)
  const moons = skyEvents(...range).filter(({ kind }) => kind === 'full-moon')
  expect(moons).toHaveLength(1)
  const events = mergeEvents(passes, moons)
  expect(events).toHaveLength(passes.length + 1)
  expect(events.map(({ start }) => start)).toEqual(
    events.map(({ start }) => start).sort((a, b) => a - b),
  )
  expect(events[0]!.kind).toBe('pass')
  expect(events.at(-1)!.kind).toBe('pass')
  expect(mergeEvents([], moons)).toEqual(moons)
  expect(mergeEvents([], [])).toEqual([])
})
