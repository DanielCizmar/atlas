import type { ModelStatus } from '../../scenes/globe/stationView'
import type { PartId } from '../../scenes/globe/stationParts'
import { overview, parts } from './stationFacts'

interface Props {
  model: ModelStatus
  /** How much of the view has loaded while the camera waits, from 0 to 1. */
  wait: number | null
  part: PartId | null
  onPart: (part: PartId | null) => void
  /** The part under the pointer in the list, to point it out on the model. */
  onHint: (part: PartId | null) => void
}

const entries = [
  [null, 'Whole station'],
  ...(Object.keys(parts) as PartId[]).map((id) => [id, parts[id].name] as const),
] as const

/** What the station or its picked part is, above a list of the parts to fly to. */
export function StationDetails({ model, wait, part, onPart, onHint }: Props) {
  const { text, source } = part ? parts[part] : overview
  return (
    <div className="station-details">
      <div className="station-story" aria-live="polite">
        {part ? <h2>{parts[part].name}</h2> : <p>{overview.size}</p>}
        <p>
          {text}
          {source && (
            <>
              {' '}
              <a href={source.url} target="_blank" rel="noreferrer">
                Source: {source.name}
              </a>
            </>
          )}
        </p>
      </div>
      <ul className="station-parts" aria-label="Parts of the station">
        {entries.map(([id, name]) => (
          <li key={name}>
            <button
              aria-pressed={part === id}
              onClick={(event) => {
                onPart(id)
                // On phones the list is one line that scrolls sideways.
                event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center' })
              }}
              onPointerEnter={() => onHint(id)}
              onPointerLeave={() => onHint(null)}
            >
              {name}
            </button>
          </li>
        ))}
      </ul>
      <div role="status">
        {wait !== null && <p className="provenance">Loading the view from the station…</p>}
        {wait === null && model === 'loading' && (
          <p className="provenance">Loading the 3D model…</p>
        )}
        {model === 'failed' && (
          <p className="notice">The 3D model could not load. Go back and open it again to retry.</p>
        )}
      </div>
      {wait !== null && (
        <progress className="station-progress" aria-label="Loading the view" value={wait} />
      )}
    </div>
  )
}
