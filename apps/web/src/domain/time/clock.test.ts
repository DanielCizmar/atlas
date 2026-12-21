import { describe, expect, it } from 'vitest'
import { MAX_UTC, MIN_UTC, createClock, timeAt } from './clock'

function fakeSource(start = Date.UTC(2026, 11, 21, 12)) {
  let now = start
  const source = () => now
  return Object.assign(source, { advance: (ms: number) => (now += ms) })
}

describe('createClock', () => {
  it('starts live and follows the time source', () => {
    const source = fakeSource()
    const clock = createClock(source)
    source.advance(1500)
    expect(clock.now()).toBe(Date.UTC(2026, 11, 21, 12, 0, 1, 500))
    expect(clock.getState()).toMatchObject({ live: true, paused: false, rate: 1 })
  })

  it('freezes while paused and resumes from the frozen instant', () => {
    const source = fakeSource()
    const clock = createClock(source)
    source.advance(1000)
    clock.pause()
    source.advance(60_000)
    expect(clock.now()).toBe(Date.UTC(2026, 11, 21, 12, 0, 1))
    clock.play()
    source.advance(2000)
    expect(clock.now()).toBe(Date.UTC(2026, 11, 21, 12, 0, 3))
    expect(clock.getState().live).toBe(false)
  })

  it('keeps the current instant when the rate changes', () => {
    const source = fakeSource()
    const clock = createClock(source)
    source.advance(1000)
    clock.setRate(3600)
    source.advance(500)
    expect(clock.now()).toBe(Date.UTC(2026, 11, 21, 12, 30, 1))
    expect(() => clock.setRate(0)).toThrow(RangeError)
    expect(() => clock.setRate(Number.NaN)).toThrow(RangeError)
  })

  it('crosses midnight and the year boundary in UTC', () => {
    const source = fakeSource(Date.UTC(2026, 11, 31, 23, 59, 59))
    const clock = createClock(source)
    clock.setRate(60)
    source.advance(1000)
    expect(new Date(clock.now()).toISOString()).toBe('2027-01-01T00:00:59.000Z')
  })

  it('seeks while paused or playing and clamps to the supported range', () => {
    const source = fakeSource()
    const clock = createClock(source)
    clock.pause()
    clock.seek(Date.UTC(1969, 6, 20, 20, 17))
    source.advance(5000)
    expect(clock.now()).toBe(Date.UTC(1969, 6, 20, 20, 17))
    clock.seek(Date.UTC(3000, 0, 1))
    expect(clock.now()).toBe(MAX_UTC)
    clock.seek(-1e15)
    expect(clock.now()).toBe(MIN_UTC)
    expect(() => clock.seek(Number.NaN)).toThrow(RangeError)
  })

  it('stops at the end of the supported range during playback', () => {
    const source = fakeSource(MAX_UTC - 1000)
    const clock = createClock(source)
    clock.setRate(86400)
    source.advance(1000)
    expect(clock.now()).toBe(MAX_UTC)
  })

  it('returns to now at the real rate', () => {
    const source = fakeSource()
    const clock = createClock(source)
    clock.setRate(86400)
    clock.pause()
    clock.seek(Date.UTC(2000, 0, 1))
    source.advance(10_000)
    clock.returnToNow()
    expect(clock.getState()).toMatchObject({ live: true, paused: false, rate: 1 })
    expect(clock.now()).toBe(source())
  })

  it('notifies subscribers once per change and stops after unsubscribe', () => {
    const clock = createClock(fakeSource())
    let calls = 0
    const unsubscribe = clock.subscribe(() => calls++)
    clock.pause()
    clock.pause()
    clock.setRate(60)
    unsubscribe()
    clock.play()
    expect(calls).toBe(2)
  })
})

describe('timeAt', () => {
  it('returns the anchor while paused', () => {
    const state = { utc: 1000, real: 0, rate: 60, paused: true, live: false }
    expect(timeAt(state, 1e9)).toBe(1000)
  })
})
