import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router'
import { countries, placeIconsShown, useSwitch } from '../../app/settings'
import { formatCoordinates } from '../../domain/coordinates/format'
import type { Globe } from '../../scenes/globe/createGlobe'
import { ViewerControls } from '../viewer/ViewerControls'
import { PlaceDetails } from './PlaceDetails'
import { PlacesMenu } from './PlacesMenu'
import { places, type Place } from './places'
import { ShareEarth } from './ShareEarth'

const toggles = [
  ['Famous places', placeIconsShown],
  ['Country names', countries.earth.names],
  ['Country borders', countries.earth.outlines],
] as const

interface Props {
  globe: Globe | null
  /** The place in view, if any. */
  place?: Place
  position: string
  /** Explains parts of a shared link that could not be applied. */
  notice: string
}

export function EarthControls({ globe, place, position, notice }: Props) {
  const navigate = useNavigate()
  const icons = useSwitch(placeIconsShown)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!globe || !icons) return
    globe.markPlaces(places, (id) => void navigate(`/earth/${id}`))
    return () => globe.markPlaces([])
  }, [globe, icons, navigate])
  useEffect(() => globe?.showPlace(place ?? null), [globe, place])
  useEffect(() => () => globe?.showPlace(null), [globe])
  useEffect(() => {
    if (!place) return
    // The link that led here is gone, so keyboards and screen readers continue from the title.
    title.current?.focus({ preventScroll: true })
    const leave = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (document.querySelector('dialog[open], .popover-panel')) return
      void navigate('/earth')
    }
    window.addEventListener('keydown', leave)
    return () => window.removeEventListener('keydown', leave)
  }, [place, navigate])
  return (
    <ViewerControls
      globe={globe}
      label="Earth viewer"
      toggles={place ? [] : toggles}
      back={place && { to: '/earth', label: 'Earth' }}
      centerLabel="Reset view"
      onCenter={() => globe?.reset()}
      readout={
        <>
          <h1 ref={title} tabIndex={-1}>
            {place?.name ?? 'Earth'}
          </h1>
          <p className="micro">
            {place ? formatCoordinates(place.latitude, place.longitude) : position}
          </p>
          {place && <PlaceDetails place={place} />}
          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}
        </>
      }
    >
      {/* A new key closes the list after a choice. */}
      <PlacesMenu key={place?.id} globe={globe} current={place?.id} />
      <ShareEarth globe={globe} place={place} />
    </ViewerControls>
  )
}
