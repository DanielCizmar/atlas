import { useState } from 'react'
import { clock } from '../../app/clock'
import { encodeEarthLink } from '../../domain/share/link'
import type { Globe } from '../../scenes/globe/createGlobe'
import { ShareMenu } from '../viewer/ShareMenu'
import type { Place } from './places'

export function ShareEarth({ globe, place }: { globe: Globe | null; place?: Place | undefined }) {
  const [url, setUrl] = useState('')
  const [live, setLive] = useState(true)
  const where = place ? 'at the same place' : 'with the same camera'

  function capture() {
    const { live } = clock.getState()
    const query = encodeEarthLink({
      time: live ? 'now' : clock.now(),
      view: place ? undefined : globe?.view(),
    })
    setUrl(`${location.origin}/earth${place ? `/${place.id}` : ''}?${query}`)
    setLive(live)
  }

  return (
    <ShareMenu
      name="view"
      title="ATLAS Earth"
      url={url}
      about={
        live
          ? `Opens at the reader’s current time ${where}.`
          : `Opens at this exact UTC time ${where}, paused.`
      }
      disabled={!globe}
      onOpen={capture}
    />
  )
}
