/** Milliseconds since the Unix epoch, UTC. */
export type TimeSource = () => number

export interface ClockState {
  /** Simulated UTC instant at the anchor, in milliseconds. */
  readonly utc: number
  /** Real time source reading at the anchor, in milliseconds. */
  readonly real: number
  /** Simulated milliseconds per real millisecond. */
  readonly rate: number
  readonly paused: boolean
  /** Follows the time source at the real rate. */
  readonly live: boolean
}

/** Supported simulation range, inclusive. */
export const MIN_UTC = Date.UTC(1900, 0, 1)
export const MAX_UTC = Date.UTC(2100, 11, 31, 23, 59, 59, 999)

export const RATES = [1, 60, 3600, 86400] as const
export type Rate = (typeof RATES)[number]

const clamp = (utc: number) => Math.min(MAX_UTC, Math.max(MIN_UTC, utc))

/** Simulated UTC at a real time source reading. Uses elapsed time, not frames. */
export function timeAt(state: ClockState, real: number) {
  if (state.paused) return state.utc
  return clamp(state.utc + (real - state.real) * state.rate)
}

export interface Clock {
  getState(): ClockState
  subscribe(listener: () => void): () => void
  now: () => number
  pause(): void
  play(): void
  setRate(rate: number): void
  seek(utc: number): void
  returnToNow(): void
}

export function createClock(source: TimeSource = Date.now): Clock {
  const start = source()
  let state: ClockState = { utc: clamp(start), real: start, rate: 1, paused: false, live: true }
  const listeners = new Set<() => void>()

  function update(change: Partial<ClockState>) {
    const real = source()
    state = { ...state, utc: timeAt(state, real), real, live: false, ...change }
    listeners.forEach((listener) => listener())
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    now: () => timeAt(state, source()),
    pause() {
      if (!state.paused) update({ paused: true })
    },
    play() {
      if (state.paused) update({ paused: false })
    },
    setRate(rate) {
      if (!Number.isFinite(rate) || rate <= 0) throw new RangeError(`Invalid clock rate: ${rate}`)
      if (rate !== state.rate) update({ rate })
    },
    seek(utc) {
      if (!Number.isFinite(utc)) throw new RangeError(`Invalid UTC instant: ${utc}`)
      update({ utc: clamp(utc) })
    },
    returnToNow() {
      const real = source()
      update({ utc: clamp(real), rate: 1, paused: false, live: true })
    },
  }
}
