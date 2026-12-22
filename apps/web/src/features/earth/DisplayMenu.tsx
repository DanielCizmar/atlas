import { SlidersHorizontal } from 'lucide-react'
import {
  setCountryNames,
  setCountryOutlines,
  setQuality,
  useCountryNames,
  useCountryOutlines,
  useQuality,
} from '../../app/settings'
import type { Quality } from '../../scenes/globe/createGlobe'
import { Popover } from './Popover'

const options: readonly [Quality, string, string][] = [
  ['auto', 'Auto', 'Adapts to this device'],
  ['low', 'Low', 'Faster, without sun glint or haze'],
  ['high', 'High', 'Sharpest, uses more power'],
]

export function DisplayMenu() {
  const quality = useQuality()
  const names = useCountryNames()
  const outlines = useCountryOutlines()
  return (
    <Popover label="Display" icon={<SlidersHorizontal />}>
      <div className="display-toggles">
        <label>
          Country names
          <input
            type="checkbox"
            checked={names}
            onChange={(event) => setCountryNames(event.target.checked)}
          />
        </label>
        <label>
          Country borders
          <input
            type="checkbox"
            checked={outlines}
            onChange={(event) => setCountryOutlines(event.target.checked)}
          />
        </label>
      </div>
      <fieldset className="quality-options">
        <legend>Quality</legend>
        {options.map(([value, label, hint]) => (
          <label key={value}>
            <input
              type="radio"
              name="quality"
              value={value}
              checked={quality === value}
              onChange={() => setQuality(value)}
            />
            <span>
              <strong>{label}</strong>
              <small>{hint}</small>
            </span>
          </label>
        ))}
      </fieldset>
    </Popover>
  )
}
