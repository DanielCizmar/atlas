import { useSyncExternalStore } from 'react'
import type { Quality } from '../scenes/globe/createGlobe'

/** A choice shared by every scene and remembered between visits. The first value is the default. */
function createSetting<T extends string>(key: string, values: readonly [T, ...T[]]) {
  let current: T = values[0]
  try {
    const saved = localStorage.getItem(key)
    current = values.find((value) => value === saved) ?? current
  } catch {
    // Storage can be blocked. Keep the default.
  }
  const listeners = new Set<() => void>()
  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }
  return {
    set(next: T) {
      current = next
      try {
        localStorage.setItem(key, next)
      } catch {
        // Private browsing can refuse storage. The choice still applies to this visit.
      }
      listeners.forEach((listener) => listener())
    },
    use: () => useSyncExternalStore(subscribe, () => current),
  }
}

const quality = createSetting<Quality>('atlas.quality', ['auto', 'low', 'high'])
export const setQuality = quality.set
export const useQuality = quality.use

function createSwitch(key: string, initial: boolean) {
  const setting = createSetting(key, initial ? ['on', 'off'] : ['off', 'on'])
  return {
    set: (on: boolean) => setting.set(on ? 'on' : 'off'),
    use: () => setting.use() === 'on',
  }
}
export type Switch = ReturnType<typeof createSwitch>

export function useSwitch({ use }: Switch) {
  return use()
}

/** Each globe module remembers its own choice. Orbital starts without countries. */
export const countries = {
  earth: {
    names: createSwitch('atlas.countryNames', true),
    outlines: createSwitch('atlas.countryOutlines', true),
  },
  orbital: {
    names: createSwitch('atlas.orbital.countryNames', false),
    outlines: createSwitch('atlas.orbital.countryOutlines', false),
  },
}
export const placeIconsShown = createSwitch('atlas.places', true)
export const orbitLine = createSwitch('atlas.orbital.orbit', true)
export const groundTrackLine = createSwitch('atlas.orbital.groundTrack', true)

/** The zone in which Moments shows times. `local` is the browser's own. */
export const zones = [
  'local',
  'UTC',
  ...Intl.supportedValuesOf('timeZone').filter((z) => z !== 'UTC'),
]
const timeZone = createSetting('atlas.timeZone', zones as [string, ...string[]])
export const setTimeZone = timeZone.set
export const useTimeZone = timeZone.use

/** How many days ahead Moments looks. A month always holds a full Moon. */
export type CalendarRange = '31' | '7' | '366'
const calendarRange = createSetting<CalendarRange>('atlas.calendarRange', ['31', '7', '366'])
export const setCalendarRange = calendarRange.set
export const useCalendarRange = calendarRange.use
