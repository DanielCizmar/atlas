import { ArrowLeft, LocateFixed, Minus, Plus } from 'lucide-react'
import { Link } from 'react-router'
import type { Globe } from '../../scenes/globe/createGlobe'
import { TimeControls } from '../time/TimeControls'
import { QualityMenu } from './QualityMenu'

export function EarthControls({ globe, position }: { globe: Globe | null; position: string }) {
  return (
    <section aria-label="Earth viewer">
      <Link className="back flex items-center gap-2" to="/">
        <ArrowLeft size={17} /> Modules
      </Link>
      <div className="readout">
        <h1>Earth</h1>
        <p className="micro">{position}</p>
      </div>
      <div className="controls flex flex-col gap-2">
        <button aria-label="Zoom in" disabled={!globe} onClick={() => globe?.zoom(true)}>
          <Plus />
        </button>
        <button aria-label="Zoom out" disabled={!globe} onClick={() => globe?.zoom(false)}>
          <Minus />
        </button>
        <button aria-label="Reset view" disabled={!globe} onClick={() => globe?.reset()}>
          <LocateFixed />
        </button>
        <QualityMenu />
      </div>
      <TimeControls />
    </section>
  )
}
