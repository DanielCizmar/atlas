import { clock, useClock } from '../../app/clock'
import { nextMorning, sunHeight } from '../../domain/astronomy/sun'
import type { Place } from './places'

/** Below this the ground is dark. The Sun is about 3 degrees under the horizon. */
const dark = -0.05

export function PlaceDetails({ place }: { place: Place }) {
  const { utc } = useClock()
  const { latitude, longitude, text, source } = place
  return (
    <div className="orbit-notes">
      <div className="close-up place-details">
        <div className="story">
          <p>
            {text}{' '}
            <a href={source.url} target="_blank" rel="noreferrer">
              Source: {source.name}
            </a>
          </p>
        </div>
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
