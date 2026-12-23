import type { ReactNode } from 'react'
import { ArrowLeft, LocateFixed, Minus, Plus } from 'lucide-react'
import { Link } from 'react-router'
import type { Rate } from '../../domain/time/clock'
import type { Globe } from '../../scenes/globe/createGlobe'
import { TimeControls } from '../time/TimeControls'
import { DisplayMenu, type DisplayToggle } from './DisplayMenu'

interface Props {
  globe: Globe | null
  /** Where the link in the corner leads. The menu by default. */
  back?: { to: string; label: string } | undefined
  /** The fastest clock speed that this view can show. */
  maxRate?: Rate
  label: string
  centerLabel: string
  /** For a button that switches following on and off. */
  centered?: boolean
  /** Unavailable while undefined. */
  onCenter: (() => void) | undefined
  readout: ReactNode
  toggles: readonly DisplayToggle[]
  /** Extra buttons for one module. */
  children?: ReactNode
}

/** The frame shared by modules that use the globe. */
export function ViewerControls({
  globe,
  back = { to: '/', label: 'Modules' },
  maxRate,
  label,
  centerLabel,
  centered,
  onCenter,
  readout,
  toggles,
  children,
}: Props) {
  return (
    <section className="module" aria-label={label}>
      <Link className="back flex items-center gap-2" to={back.to}>
        <ArrowLeft size={17} /> {back.label}
      </Link>
      <div className="readout">{readout}</div>
      <div className="controls flex flex-col gap-2">
        <button aria-label="Zoom in" disabled={!globe} onClick={() => globe?.zoom(true)}>
          <Plus />
        </button>
        <button aria-label="Zoom out" disabled={!globe} onClick={() => globe?.zoom(false)}>
          <Minus />
        </button>
        <button
          aria-label={centerLabel}
          aria-pressed={centered}
          disabled={!globe || !onCenter}
          onClick={onCenter}
        >
          <LocateFixed />
        </button>
        {children}
        <DisplayMenu toggles={toggles} />
      </div>
      <TimeControls maxRate={maxRate} />
    </section>
  )
}
