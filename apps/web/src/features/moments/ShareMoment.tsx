import { useState } from 'react'
import { formatCoordinates } from '../../domain/coordinates/format'
import type { Observer } from '../../domain/coordinates/observer'
import { encodeMomentLink, type MomentLink } from '../../domain/share/momentLink'
import { ShareMenu } from '../viewer/ShareMenu'

/** Shares an opened pass or event. The place joins the link only when the user ticks it. */
export function ShareMoment({
  moment,
  title,
  observer,
}: {
  moment: Omit<MomentLink, 'place'>
  title: string
  observer: Observer | null
}) {
  const [withPlace, setWithPlace] = useState(false)
  const place = withPlace && observer ? observer : undefined
  const pass = moment.kind === 'iss-pass'
  const query = encodeMomentLink({ ...moment, ...(place && { place }) })
  return (
    <ShareMenu
      name={pass ? 'pass' : 'event'}
      title={`${title} · ATLAS`}
      url={`${location.origin}/orbital/moments?${query}`}
      about={
        !pass
          ? 'Opens this event at its peak, paused.'
          : place
            ? 'Opens this pass over the same place, paused at its highest point.'
            : 'Opens at the same time, paused. Readers see the pass from their own place.'
      }
      onOpen={() => setWithPlace(false)}
    >
      {observer && (
        <label className="share-place">
          <input
            type="checkbox"
            checked={withPlace}
            onChange={(event) => setWithPlace(event.target.checked)}
          />
          <span>
            Include the place
            <small>
              {formatCoordinates(observer.latitude, observer.longitude)}, within about 1 km. Anyone
              with the link can read it.
            </small>
          </span>
        </label>
      )}
    </ShareMenu>
  )
}
