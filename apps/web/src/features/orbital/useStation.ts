import { useCallback, useEffect, useState } from 'react'
import type { Elements } from '../../domain/orbit/elements'
import { parseSnapshot } from '../../domain/orbit/snapshot'

const iss = 'satellite:25544'
/** Ask again once the loaded snapshot is this old, also while it stays in use. The job runs every 6 hours. */
const REFRESH_MS = 3_600_000

export interface Station {
  elements: Elements
  source: string
}

/** Loads the ISS elements on the first visit to a module that needs them. Known elements survive a failed refresh. */
export function useStation(wanted: boolean) {
  const [station, setStation] = useState<Station>()
  const [loadedAt, setLoadedAt] = useState(-Infinity)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!wanted) return
    const left = loadedAt + REFRESH_MS - performance.now()
    if (left > 0) {
      const timer = setTimeout(() => setAttempt((n) => n + 1), left)
      return () => clearTimeout(timer)
    }
    const controller = new AbortController()
    async function load() {
      const response = await fetch('/data/orbits/stations.json', { signal: controller.signal })
      if (!response.ok) throw new Error(`Orbit snapshot returned ${response.status}`)
      const { satellites, source } = parseSnapshot(await response.json())
      const elements = satellites.find(({ id }) => id === iss)
      if (!elements) throw new Error('Orbit snapshot has no ISS record')
      setStation({ elements, source })
      setLoadedAt(performance.now())
    }
    load().catch((reason: unknown) => {
      if (controller.signal.aborted) return
      console.warn(reason)
      setFailed(true)
    })
    return () => controller.abort()
  }, [wanted, loadedAt, attempt])

  const retry = useCallback(() => {
    setFailed(false)
    setAttempt((n) => n + 1)
  }, [])
  return { station, failed: failed && !station, retry }
}
