import { useSyncExternalStore } from 'react'
import { isObserver, type Observer } from '../domain/coordinates/observer'

const key = 'atlas.observer'

function load(): Observer | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    return isObserver(saved) ? saved : null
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
