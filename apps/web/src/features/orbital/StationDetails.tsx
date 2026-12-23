import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import type { ModelStatus } from '../../scenes/globe/stationView'
import type { PartId } from '../../scenes/globe/stationParts'
import { facts, figures, parts } from './stationFacts'

interface Props {
  model: ModelStatus
  /** How much of the view has loaded while the camera waits, from 0 to 1. */
  wait: number | null
  part: PartId | null
  onPart: (part: PartId | null) => void
}

/** What the station is, one fact at a time, or the part that was picked. */
export function StationDetails({ model, wait, part, onPart }: Props) {
  const [index, setIndex] = useState(0)
  const fact = facts[index]!
  return (
    <div className="station-details">
      <dl className="station-figures">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="station-story" aria-live="polite">
        {part ? (
          <>
            <h2>{parts[part].name}</h2>
            <p>{parts[part].text}</p>
          </>
        ) : (
          <p>
            {fact.text}{' '}
            <a href={fact.url} target="_blank" rel="noreferrer">
              {fact.source}
              <ArrowUpRight aria-hidden="true" />
            </a>
          </p>
        )}
      </div>
      <div className="station-actions">
        <button
          onClick={() => {
            if (part) onPart(null)
            else setIndex((index + 1) % facts.length)
          }}
        >
          {part ? 'Back to facts' : 'Next fact'}
        </button>
        <select
          aria-label="Part of the station"
          value={part ?? ''}
          onChange={(event) => onPart((event.target.value || null) as PartId | null)}
        >
          <option value="">Parts of the station</option>
          {Object.entries(parts).map(([id, { name }]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </div>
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
      {wait === null && model === 'ready' && (
        <p className="provenance">
          NASA model without visiting spacecraft. Array angles are illustrative. Clouds come from
          recent satellite pictures.
        </p>
      )}
    </div>
  )
}
