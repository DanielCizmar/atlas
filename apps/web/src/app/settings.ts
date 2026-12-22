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
const countryNames = createSetting('atlas.countryNames', ['on', 'off'])
const countryOutlines = createSetting('atlas.countryOutlines', ['on', 'off'])

export const setQuality = quality.set
export const useQuality = quality.use
export const setCountryNames = (shown: boolean) => countryNames.set(shown ? 'on' : 'off')
export const useCountryNames = () => countryNames.use() === 'on'
export const setCountryOutlines = (shown: boolean) => countryOutlines.set(shown ? 'on' : 'off')
export const useCountryOutlines = () => countryOutlines.use() === 'on'
