import { moonPhase } from '../astronomy/moon'
import { MAX_UTC, MIN_UTC } from '../time/clock'
import type { Pass } from './passes'

export type CalendarEvent =
  | { readonly kind: 'full-moon'; readonly start: number; readonly end: number }
  | { readonly kind: 'pass'; readonly start: number; readonly end: number; readonly pass: Pass }

const day = 86_400_000
/** Degrees past the point opposite the Sun, negative before it. */
const pastFull = (utc: number) => moonPhase(utc) - 180

/**
 * Instants of full Moon from `from` up to but not including `to`, UTC milliseconds, cut to the
 * years that the clock supports.
 */
export function fullMoons(from: number, to: number): number[] {
  const start = Math.max(from, MIN_UTC)
  const end = Math.min(to, MAX_UTC)
  const found: number[] = []
  for (let a = start; a < end; a += day) {
    let [low, high] = [a, Math.min(a + day, end)]
    // The Moon gains about 12° a day. The jump from 360° back to 0° at new Moon goes the other way.
    if (!(pastFull(low) <= 0 && pastFull(high) > 0)) continue
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2)
      if (pastFull(middle) <= 0) low = middle
      else high = middle
    }
    found.push(low)
  }
  return found
}

/** Passes and full Moons in one list, in the order in which they start. */
export function mergeEvents(passes: readonly Pass[], moons: readonly number[]): CalendarEvent[] {
  return [
    ...passes.map(
      (pass) => ({ kind: 'pass', start: pass.rise.utc, end: pass.set.utc, pass }) as const,
    ),
    ...moons.map((utc) => ({ kind: 'full-moon', start: utc, end: utc }) as const),
  ].sort((a, b) => a.start - b.start)
}
