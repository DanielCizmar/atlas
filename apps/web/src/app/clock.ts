import { useSyncExternalStore } from 'react'
import { createClock } from '../domain/time/clock'

/** The single simulation clock shared by every module. */
export const clock = createClock()

let shown = clock.now()

function subscribeShown(listener: () => void) {
  const tick = () => {
    shown = clock.now()
    listener()
  }
  const unsubscribe = clock.subscribe(tick)
  const timer = setInterval(tick, 200)
  return () => {
    unsubscribe()
    clearInterval(timer)
  }
}

/** Clock state alone, which changes only when someone uses the controls. */
export const useClockState = () => useSyncExternalStore(clock.subscribe, clock.getState)

/** Clock state and the displayed UTC instant, refreshed a few times per second. */
export function useClock() {
  const state = useSyncExternalStore(clock.subscribe, clock.getState)
  const utc = useSyncExternalStore(subscribeShown, () => shown)
  return { state, utc }
}
