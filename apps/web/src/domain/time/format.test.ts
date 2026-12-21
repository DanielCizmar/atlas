import { describe, expect, it } from 'vitest'
import { formatLocal, formatLongDate, fromUtcInputValue, toUtcInputValue, utcParts } from './format'

describe('UTC input values', () => {
  it('round-trips minute precision in UTC', () => {
    const utc = Date.UTC(2026, 11, 21, 23, 59, 42)
    expect(toUtcInputValue(utc)).toBe('2026-12-21T23:59')
    expect(fromUtcInputValue('2026-12-21T23:59')).toBe(Date.UTC(2026, 11, 21, 23, 59))
    expect(fromUtcInputValue('2026-12-21T23:59:30')).toBe(Date.UTC(2026, 11, 21, 23, 59, 30))
  })

  it('rejects incomplete and impossible values', () => {
    expect(fromUtcInputValue('')).toBeNull()
    expect(fromUtcInputValue('2026-12-21')).toBeNull()
    expect(fromUtcInputValue('2026-13-01T00:00')).toBeNull()
  })
})

describe('display formats', () => {
  it('splits UTC date and time', () => {
    expect(utcParts(Date.UTC(1969, 6, 20, 20, 17, 40))).toEqual({
      date: '1969-07-20',
      time: '20:17:40',
    })
  })

  it('writes the full UTC date', () => {
    expect(formatLongDate(Date.UTC(2026, 11, 21, 23, 59))).toBe('Monday, 21 December 2026')
  })

  it('names the local zone across daylight saving time', () => {
    expect(formatLocal(Date.UTC(2026, 0, 15, 12), 'Europe/Bratislava')).toBe('15 Jan, 13:00 CET')
    expect(formatLocal(Date.UTC(2026, 6, 15, 12), 'Europe/Bratislava')).toBe('15 Jul, 14:00 CEST')
  })
})
