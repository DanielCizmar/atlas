import { describe, expect, it } from 'vitest'
import { DAY, rulerTicks, scaleFor } from './scale'

describe('rulerTicks', () => {
  it('centres the current instant and labels the day scale in UTC', () => {
    const utc = Date.UTC(2026, 11, 21, 12)
    const ticks = rulerTicks(utc, 240, 'day')
    expect(ticks).toHaveLength(25)
    expect(ticks[0]).toEqual({ x: 0, level: 2, label: '21 Dec' })
    expect(ticks[12]).toEqual({ x: 120, level: 1, label: '12:00' })
    expect(ticks[13]).toEqual({ x: 130, level: 0 })
    expect(ticks[24]).toEqual({ x: 240, level: 2, label: '22 Dec' })
  })

  it('moves ticks smoothly between whole hours', () => {
    const ticks = rulerTicks(Date.UTC(2026, 11, 21, 12, 30), 240, 'day')
    expect(ticks[0]?.x).toBe(5)
    expect(ticks.every((tick) => tick.x >= 0 && tick.x <= 240)).toBe(true)
  })

  it('marks months and the new year on the month scale', () => {
    const ticks = rulerTicks(Date.UTC(2027, 0, 1), 300, 'month')
    expect(ticks.find((tick) => tick.x === 150)).toEqual({ x: 150, level: 2, label: 'Jan 2027' })
    expect(ticks.find((tick) => tick.label === '22')?.level).toBe(1)
    expect(ticks).toHaveLength(31)
  })

  it('switches to the month scale at one day per second', () => {
    expect(scaleFor(3600)).toBe('day')
    expect(scaleFor(86400)).toBe('month')
    expect(DAY).toBe(86_400_000)
  })
})
