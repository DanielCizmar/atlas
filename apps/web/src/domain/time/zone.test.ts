import { expect, it } from 'vitest'
import { nearClockChange, zonedTime } from './zone'

const prague = 'Europe/Prague'

it('moves an instant to the next or previous day across midnight', () => {
  const utc = Date.UTC(2026, 11, 31, 23, 30, 5)
  expect(zonedTime(utc, 'UTC')).toEqual({
    date: '2026-12-31',
    day: 'Thu, 31 Dec 2026',
    time: '23:30:05',
    zone: 'UTC',
  })
  expect(zonedTime(utc, prague)).toEqual({
    date: '2027-01-01',
    day: 'Fri, 1 Jan 2027',
    time: '00:30:05',
    zone: 'CET',
  })
  expect(zonedTime(utc, 'America/New_York')).toMatchObject({ date: '2026-12-31', time: '18:30:05' })
  // Midnight is 00, never 24.
  expect(zonedTime(Date.UTC(2026, 11, 31, 23), prague).time).toBe('00:00:00')
})

it('tells the repeated hour apart when daylight saving time ends', () => {
  const first = Date.UTC(2026, 9, 25, 0, 30)
  const second = first + 3_600_000
  expect(zonedTime(first, prague)).toMatchObject({ time: '02:30:00', zone: 'CEST' })
  expect(zonedTime(second, prague)).toMatchObject({ time: '02:30:00', zone: 'CET' })
  expect(nearClockChange(first, prague)).toBe(true)
  expect(nearClockChange(second, prague)).toBe(true)
  expect(nearClockChange(first, 'UTC')).toBe(false)
  expect(nearClockChange(first + 2 * 86_400_000, prague)).toBe(false)
})

it('skips the missing hour when daylight saving time starts', () => {
  const before = Date.UTC(2026, 2, 29, 0, 59, 59)
  expect(zonedTime(before, prague)).toMatchObject({ time: '01:59:59', zone: 'CET' })
  expect(zonedTime(before + 1000, prague)).toMatchObject({ time: '03:00:00', zone: 'CEST' })
})
