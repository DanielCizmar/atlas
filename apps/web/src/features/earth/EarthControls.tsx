import { countries } from '../../app/settings'
import type { Globe } from '../../scenes/globe/createGlobe'
import { ViewerControls } from '../viewer/ViewerControls'
import { ShareMenu } from './ShareMenu'

const toggles = [
  ['Country names', countries.earth.names],
  ['Country borders', countries.earth.outlines],
] as const

interface Props {
  globe: Globe | null
  position: string
  /** Explains parts of a shared link that could not be applied. */
  notice: string
}

export function EarthControls({ globe, position, notice }: Props) {
  return (
    <ViewerControls
      globe={globe}
      label="Earth viewer"
      toggles={toggles}
      centerLabel="Reset view"
      onCenter={() => globe?.reset()}
      readout={
        <>
          <h1>Earth</h1>
          <p className="micro">{position}</p>
          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}
        </>
      }
    >
      <ShareMenu globe={globe} />
    </ViewerControls>
  )
}
