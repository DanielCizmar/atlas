import { clock, useClock } from '../../app/clock'
import { nextMorning, sunHeight } from '../../domain/astronomy/sun'
import { photos } from './photos'
import { PlacePhoto } from './PlacePhoto'
import type { Place } from './places'

/** Below this the ground is dark. The Sun is about 3 degrees under the horizon. */
const dark = -0.05

export function PlaceDetails({ place }: { place: Place }) {
  const { utc } = useClock()
  const { id, name, latitude, longitude, text, source, modelHeading } = place
  const photo = photos[id]
  return (
    <div className="orbit-notes">
      <div className="close-up place-details">
        {photo && <PlacePhoto key={id} id={id} name={name} photo={photo} />}
        <div className="story">
          <p>
            {text}{' '}
            <a href={source.url} target="_blank" rel="noreferrer">
              Source: {source.name}
            </a>
          </p>
        </div>
        {modelHeading !== undefined && (
          <p className="provenance scale-note">The 3D model is not to scale.</p>
        )}
        {sunHeight(utc, latitude, longitude) < dark && (
          <p className="night">
            It is night there.{' '}
            <button onClick={() => clock.seek(nextMorning(clock.now(), longitude))}>
              See it by day
            </button>
          </p>
        )}
      </div>
    </div>
  )
}
