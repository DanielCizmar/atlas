import { useId, useRef, useState } from 'react'
import { Telescope } from 'lucide-react'
import { setObserver, useObserver } from '../../app/observer'
import { formatAzimuth, formatElevation } from '../../domain/coordinates/format'
import {
  observerLimits,
  parseObserver,
  sightingOf,
  type Observer,
} from '../../domain/coordinates/observer'
import { Popover } from '../viewer/Popover'

const fields = [
  ['latitude', 'Latitude', '° N'],
  ['longitude', 'Longitude', '° E'],
  ['height', 'Height', 'm'],
] as const

const limit = (value: number) => String(value).replace('-', '−')

interface Props {
  /** What the observer looks for, such as `ISS`. Without it the panel only sets the place. */
  target?: string
  /** Earth-fixed kilometres at the shown time, or nothing while unknown. */
  position?: readonly [number, number, number] | undefined
}

/** Sets the place of observation and, given a target, says where to look for a target from there. */
export function ObserverMenu(props: Props) {
  return (
    <Popover label="Observer" icon={<Telescope />}>
      <ObserverPanel {...props} />
    </Popover>
  )
}

export function ObserverPanel({ target, position }: Props) {
  const observer = useObserver()
  const [text, setText] = useState(() => ({
    latitude: String(observer?.latitude ?? ''),
    longitude: String(observer?.longitude ?? ''),
    height: String(observer?.height ?? 0),
  }))
  const [invalid, setInvalid] = useState<readonly (keyof Observer)[]>([])
  const [status, setStatus] = useState('')
  const form = useRef<HTMLFormElement>(null)
  const id = useId()
  const sighting = observer && position && sightingOf(observer, position)

  const focus = (field: keyof Observer) =>
    form.current?.querySelector<HTMLInputElement>(`[name="${field}"]`)?.focus()

  function save() {
    const parsed = parseObserver(text)
    if ('invalid' in parsed) {
      setInvalid(parsed.invalid)
      setStatus('')
      focus(parsed.invalid[0]!)
      return
    }
    setInvalid([])
    setObserver(parsed.observer)
    setStatus('Saved in this browser only.')
  }

  function clear() {
    setObserver(null)
    setText({ latitude: '', longitude: '', height: '0' })
    setInvalid([])
    setStatus('Observer cleared.')
    // The button that was pressed disappears.
    focus('latitude')
  }

  return (
    <form
      ref={form}
      className="observer-panel"
      aria-label="Observer"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      {observer && target && (
        <section className="sighting" aria-label={`${target} from the observer`}>
          {sighting ? (
            <>
              <p className="where">
                {target} is {sighting.elevation > 0 ? 'above' : 'below'} the horizon
              </p>
              <dl>
                <div>
                  <dt>Azimuth</dt>
                  <dd>{formatAzimuth(sighting.azimuth)}</dd>
                </div>
                <div>
                  <dt>Elevation</dt>
                  <dd>{formatElevation(sighting.elevation)}</dd>
                </div>
                <div>
                  <dt>Distance</dt>
                  <dd>{Math.round(sighting.distance).toLocaleString('en-GB')} km</dd>
                </div>
              </dl>
              <p>Calculated geometry. It does not mean the {target} can be seen.</p>
            </>
          ) : (
            <p>The {target} position is not available for this time.</p>
          )}
        </section>
      )}
      {fields.map(([field, label, unit]) => {
        const wrong = invalid.includes(field)
        const [min, max] = observerLimits[field]
        return (
          <div key={field} className="observer-field">
            <label htmlFor={`${id}${field}`}>
              {label} <span>{unit}</span>
            </label>
            {/* Decimal keypads on iPhones have no minus sign. */}
            <input
              id={`${id}${field}`}
              name={field}
              autoComplete="off"
              value={text[field]}
              aria-invalid={wrong}
              aria-describedby={wrong ? `${id}${field}-error` : `${id}hint`}
              onChange={(event) => {
                setText({ ...text, [field]: event.target.value })
                setInvalid(invalid.filter((name) => name !== field))
                setStatus('')
              }}
            />
            {wrong && (
              <p id={`${id}${field}-error`} className="error">
                Enter {limit(min)} to {limit(max)}
              </p>
            )}
          </div>
        )
      })}
      <div className="share-actions">
        {observer && (
          <button type="button" onClick={clear}>
            Clear
          </button>
        )}
        <button type="submit">Save</button>
      </div>
      <p id={`${id}hint`}>
        Use minus for south and west. Height is above the WGS84 ellipsoid, up to about 100 m off sea
        level.
      </p>
      <p className="observer-status" role="status">
        {status}
      </p>
    </form>
  )
}
