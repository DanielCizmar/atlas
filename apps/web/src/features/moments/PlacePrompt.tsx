import { useEffect, useState } from 'react'
import { LocateFixed } from 'lucide-react'
import { setObserver } from '../../app/observer'
import type { Globe } from '../../scenes/globe/createGlobe'

/** About 1 km, which is plenty for the sky and keeps the exact address out of storage. */
const round = (degrees: number) => Math.round(degrees * 100) / 100

const save = ({ latitude, longitude }: { latitude: number; longitude: number }) =>
  setObserver({ latitude: round(latitude), longitude: round(longitude), height: 0 })

/** Asks where the user is: one press, or a tap on the globe. Nothing to type. */
export function PlacePrompt({ globe }: { globe: Globe | null }) {
  const [state, setState] = useState<'idle' | 'asking' | 'blocked' | 'unknown'>('idle')
  useEffect(() => {
    globe?.onPick(save)
    return () => globe?.onPick()
  }, [globe])

  function locate() {
    // Missing on pages without HTTPS in some browsers. Others refuse there.
    if (!('geolocation' in navigator)) return setState('blocked')
    setState('asking')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => save(coords),
      ({ code, PERMISSION_DENIED }) => setState(code === PERMISSION_DENIED ? 'blocked' : 'unknown'),
      { maximumAge: 3_600_000, timeout: 15_000 },
    )
  }
  return (
    <div className="place-prompt">
      <p>Add your place to see when the ISS flies over you.</p>
      <button className="replay" disabled={state === 'asking'} onClick={locate}>
        <LocateFixed aria-hidden="true" />
        {state === 'asking' ? 'Finding you…' : 'Use my location'}
      </button>
      <p>Or tap your place on the globe. It stays in this browser.</p>
      <p className="notice" role="status">
        {state === 'blocked' && 'The browser does not share your location. Tap the globe instead.'}
        {state === 'unknown' && 'Your location could not be found. Tap the globe instead.'}
      </p>
    </div>
  )
}
