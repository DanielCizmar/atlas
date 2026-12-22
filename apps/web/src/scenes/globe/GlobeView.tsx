import { useEffect, useRef, useState } from 'react'
import type { Globe } from './createGlobe'

interface Props {
  preview: boolean
  /** Simulated UTC in milliseconds, read every frame. */
  now: () => number
  onReady: (globe: Globe) => void
  onPosition: (position: string) => void
}

export function GlobeView({ preview, now, onReady, onPosition }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const [error, setError] = useState(false)
  // Only decides what loads first. Later changes go through the globe itself.
  const [startInMenu] = useState(preview)
  useEffect(() => {
    const controller = new AbortController()
    const container = host.current!
    async function load() {
      const { createGlobe } = await import('./createGlobe')
      if (controller.signal.aborted) return
      const globe = await createGlobe(
        container,
        controller.signal,
        startInMenu,
        now,
        onPosition,
        () => setError(true),
      )
      if (globe && !controller.signal.aborted) onReady(globe)
    }
    load().catch((reason: unknown) => {
      if (!controller.signal.aborted) {
        console.error(reason)
        setError(true)
      }
    })
    return () => controller.abort()
  }, [startInMenu, now, onReady, onPosition])
  return (
    <div className={preview ? 'globe preview' : 'globe'}>
      <div ref={host} className="surface" aria-hidden="true" />
      {error && <p role="alert">Earth could not load. Check WebGL 2 support and reload.</p>}
    </div>
  )
}
