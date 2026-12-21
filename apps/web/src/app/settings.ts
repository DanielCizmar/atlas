import { useSyncExternalStore } from 'react'
import type { Quality } from '../scenes/globe/createGlobe'

const key = 'atlas.quality'
const qualities: readonly Quality[] = ['auto', 'low', 'high']

function stored(): Quality {
  try {
    const value = localStorage.getItem(key)
    return qualities.find((quality) => quality === value) ?? 'auto'
  } catch {
    return 'auto'
  }
}

let quality = stored()
const listeners = new Set<() => void>()

export function setQuality(next: Quality) {
  quality = next
  try {
    localStorage.setItem(key, next)
  } catch {
    // Private browsing can refuse storage. The choice still applies to this visit.
  }
  listeners.forEach((listener) => listener())
}

/** Display quality shared by every scene, remembered between visits. */
export function useQuality() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => quality,
  )
}
