import { SlidersHorizontal } from 'lucide-react'
import { setQuality, useQuality, useSwitch, type Switch } from '../../app/settings'
import type { Quality } from '../../scenes/globe/createGlobe'
import { Popover } from './Popover'

const options: readonly [Quality, string, string][] = [
  ['auto', 'Auto', 'Adapts to this device'],
  ['low', 'Low', 'Faster, without sun glint or haze'],
  ['high', 'High', 'Sharpest, uses more power'],
]

/** A label and the setting that it turns on and off. */
export type DisplayToggle = readonly [label: string, setting: Switch]

function Toggle({ label, setting }: { label: string; setting: Switch }) {
  const checked = useSwitch(setting)
  return (
    <label>
      {label}
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => setting.set(event.target.checked)}
      />
    </label>
  )
}

export function DisplayMenu({ toggles }: { toggles: readonly DisplayToggle[] }) {
  const quality = useQuality()
  return (
    <Popover label="Display" icon={<SlidersHorizontal />}>
      <div className="display-toggles">
        {toggles.map(([label, setting]) => (
          <Toggle key={label} label={label} setting={setting} />
        ))}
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
