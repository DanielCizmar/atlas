import { useSyncExternalStore } from 'react'
import { parseObserver, type Observer } from '../domain/coordinates/observer'

const key = 'atlas.observer'

function load(): Observer | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<Observer> | null
    if (!saved) return null
    const parsed = parseObserver({
      latitude: String(saved.latitude),
      longitude: String(saved.longitude),
      height: String(saved.height),
    })
    return 'observer' in parsed ? parsed.observer : null
  } catch {
    // Storage can be blocked or hold something else. Start without an observer.
    return null
  }
}

let current = load()
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Remembers the place in this browser only. Never add it to a link without the user's consent. */
export function setObserver(next: Observer | null) {
  current = next
  try {
    if (next) localStorage.setItem(key, JSON.stringify(next))
    else localStorage.removeItem(key)
  } catch {
    // Private browsing can refuse storage. The place still applies to this visit.
  }
  listeners.forEach((listener) => listener())
}

/** The place from which every module observes the sky, if the user has set one. */
export const useObserver = () => useSyncExternalStore(subscribe, () => current)
