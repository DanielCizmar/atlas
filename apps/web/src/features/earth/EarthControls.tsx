import { ArrowLeft, LocateFixed, Minus, Plus } from 'lucide-react'
import { Link } from 'react-router'
import type { Globe } from '../../scenes/globe/createGlobe'
import { TimeControls } from '../time/TimeControls'
import { QualityMenu } from './QualityMenu'
import { ShareMenu } from './ShareMenu'

interface Props {
  globe: Globe | null
  position: string
  /** Explains parts of a shared link that could not be applied. */
  notice: string
}

export function EarthControls({ globe, position, notice }: Props) {
  return (
    <section aria-label="Earth viewer">
      <Link className="back flex items-center gap-2" to="/">
        <ArrowLeft size={17} /> Modules
      </Link>
      <div className="readout">
        <h1>Earth</h1>
        <p className="micro">{position}</p>
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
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
        <ShareMenu globe={globe} />
        <QualityMenu />
      </div>
      <TimeControls />
    </section>
  )
}
