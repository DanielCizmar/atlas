import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { countryAt, isSeam, nearbySmallCountry, parseCountries } from './countries'

const square = [0, 0, 1000, 0, 0, 1000, -1000, 0]
const hole = [400, 400, 200, 0, 0, 200, -200, 0]

describe('parseCountries', () => {
  it('skips malformed rows', () => {
    const rows = [
      ['A', [square]],
      ['', [square]],
      ['B', [[1, 2]]],
      ['C', 'x'],
      ['D', [['a']]],
      null,
    ]
    expect(parseCountries(rows).map((country) => country.name)).toEqual(['A'])
    expect(parseCountries({})).toEqual([])
  })
})

describe('countryAt', () => {
  it('leaves holes to the country inside them', () => {
    const countries = parseCountries([
      ['Outer', [square, hole]],
      ['Inner', [hole]],
    ])
    expect(countryAt(countries, 2, 2)?.name).toBe('Outer')
    expect(countryAt(countries, 5, 5)?.name).toBe('Inner')
    expect(countryAt(countries, 11, 5)).toBeUndefined()
  })

  const rows = JSON.parse(readFileSync('public/data/countries.json', 'utf8')) as unknown[]
  const countries = parseCountries(rows)

  it('reads every published country once', () => {
    expect(countries).toHaveLength(rows.length)
    expect(new Set(countries.map((country) => country.name)).size).toBe(rows.length)
  })

  it.each([
    ['Slovakia', 17.11, 48.15],
    ['Austria', 16.37, 48.21],
    ['Lesotho', 28.3, -29.5],
    ['South Africa', 28.05, -26.2],
    ['Cuba', -82.3, 23],
    ['Greenland', -40, 72],
    ['Russia', -173, 66],
    ['Russia', 178, 67],
    ['Fiji', 178, -17.8],
    ['Antarctica', 0, -89],
    ['New Zealand', 175.6, -39],
  ])('finds %s at %d, %d', (name, longitude, latitude) => {
    expect(countryAt(countries, longitude, latitude)?.name).toBe(name)
  })

  it('finds nothing at sea', () => {
    expect(countryAt(countries, -30, 30)).toBeUndefined()
    expect(countryAt(countries, 18, 35)).toBeUndefined()
  })
})

describe('nearbySmallCountry', () => {
  const rows = JSON.parse(readFileSync('public/data/countries.json', 'utf8')) as unknown[]
  const countries = parseCountries(rows)
  const near = (longitude: number, latitude: number, reach: number) =>
    nearbySmallCountry(
      countries,
      longitude,
      latitude,
      reach,
      countryAt(countries, longitude, latitude),
    )?.name

  it('finds small countries from beside them', () => {
    expect(near(12.6, 41.95, 0.4)).toBe('Vatican City')
    expect(near(12.6, 43.9, 0.4)).toBe('San Marino')
    expect(near(14.4, 36.6, 1)).toBe('Malta')
  })

  it('stays within reach and leaves the surrounding country usable', () => {
    expect(near(12.6, 41.95, 0.05)).toBeUndefined()
    expect(near(13.6, 42, 3)).toBeUndefined()
    expect(near(-30, 30, 10)).toBeUndefined()
  })

  it('does not treat larger countries as small', () => {
    const small = countries.filter((country) => country.small).map((country) => country.name)
    expect(small).toEqual(expect.arrayContaining(['Vatican City', 'Monaco', 'Malta', 'Tuvalu']))
    for (const name of ['Slovakia', 'Slovenia', 'Cyprus', 'Fiji']) expect(small).not.toContain(name)
  })
})

describe('isSeam', () => {
  it('spots the cut at 180 degrees and at the pole', () => {
    expect(isSeam([180, 65, 180, 68], 0, 1)).toBe(true)
    expect(isSeam([-180, -90, 180, -90], 0, 1)).toBe(true)
    expect(isSeam([180, 65, 179, 66], 0, 1)).toBe(false)
  })
})
