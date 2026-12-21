import { SlidersHorizontal } from 'lucide-react'
import { setQuality, useQuality } from '../../app/settings'
import type { Quality } from '../../scenes/globe/createGlobe'
import { Popover } from './Popover'

const options: readonly [Quality, string, string][] = [
  ['auto', 'Auto', 'Adapts to this device'],
  ['low', 'Low', 'Faster, without sun glint or haze'],
  ['high', 'High', 'Sharpest, uses more power'],
]

export function QualityMenu() {
  const quality = useQuality()
  return (
    <Popover label="Display quality" icon={<SlidersHorizontal />}>
      <fieldset className="quality-options">
        <legend>Display quality</legend>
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
