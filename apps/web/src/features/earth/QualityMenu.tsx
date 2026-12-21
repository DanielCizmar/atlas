import { useEffect, useRef, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { setQuality, useQuality } from '../../app/settings'
import type { Quality } from '../../scenes/globe/createGlobe'

const options: readonly [Quality, string, string][] = [
  ['auto', 'Auto', 'Adapts to this device'],
  ['low', 'Low', 'Faster, without sun glint or haze'],
  ['high', 'High', 'Sharpest, uses more power'],
]

export function QualityMenu() {
  const quality = useQuality()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])

  return (
    <div
      ref={root}
      className="quality"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return
        setOpen(false)
        toggle.current?.focus()
      }}
    >
      <button
        ref={toggle}
        aria-label="Display quality"
        aria-expanded={open}
        aria-controls="quality-options"
        onClick={() => setOpen(!open)}
      >
        <SlidersHorizontal />
      </button>
      {open && (
        <fieldset id="quality-options" className="quality-options">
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
      )}
    </div>
  )
}
