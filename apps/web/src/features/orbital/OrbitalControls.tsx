import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { clock, useClock } from '../../app/clock'
import { countries, groundTrackLine, orbitLine, useSwitch } from '../../app/settings'
import type { PartId } from '../../scenes/globe/stationParts'
import type { ModelStatus } from '../../scenes/globe/stationView'
import { formatCoordinates } from '../../domain/coordinates/format'
import { describeDistance, formatEpoch } from '../../domain/orbit/format'
import { isUsable, stateAt, USABLE_MS } from '../../domain/orbit/orbit'
import type { Globe } from '../../scenes/globe/createGlobe'
import { StationDetails } from './StationDetails'
import { ViewerControls } from '../viewer/ViewerControls'
import type { Station } from './useStation'

/** From here on the calculated position can be tens of kilometres off. */
const AGING_MS = 3 * 86_400_000

const toggles = [
  ['Orbit', orbitLine],
  ['Ground track', groundTrackLine],
  ['Country names', countries.orbital.names],
  ['Country borders', countries.orbital.outlines],
] as const

/** Clock speed up to which following is comfortable. Beyond it Earth would spin past. */
const FOLLOW_RATE = 60

interface Props {
  /** Shows the station itself instead of its place above Earth. */
  closeUp?: boolean
  globe: Globe | null
  station: Station | undefined
  failed: boolean
  onRetry: () => void
}

export function OrbitalControls({ closeUp = false, globe, station, failed, onRetry }: Props) {
  const { state: clockState, utc } = useClock()
  const orbit = useSwitch(orbitLine)
  const track = useSwitch(groundTrackLine)
  const [following, setFollowing] = useState(true)
  const tooFast = clockState.rate > FOLLOW_RATE && !clockState.paused
  const active = following && !tooFast
  useEffect(() => {
    if (!globe || !active) return
    globe.follow(() => setFollowing(false))
    return () => globe.follow()
  }, [globe, active])
  const navigate = useNavigate()
  const [model, setModel] = useState<ModelStatus>('loading')
  const [wait, setWait] = useState<number | null>(null)
  const [part, setPart] = useState<PartId | null>(null)
  useEffect(() => {
    if (!globe) return
    if (!closeUp) {
      globe.onSatellite(() => void navigate('/orbital/iss'))
      return () => globe.onSatellite()
    }
    globe.showCloseUp({ onModel: setModel, onPart: setPart, onWait: setWait })
    return () => {
      globe.showCloseUp(null)
      setWait(null)
    }
  }, [globe, closeUp, navigate])
  useEffect(() => globe?.selectPart(part), [globe, part])
  useEffect(() => {
    if (closeUp && clockState.rate > FOLLOW_RATE) clock.setRate(FOLLOW_RATE)
  }, [closeUp, clockState.rate])
  useEffect(() => {
    if (!closeUp) return
    const leave = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (document.querySelector('dialog[open], .popover-panel')) return
      void navigate('/orbital')
    }
    window.addEventListener('keydown', leave)
    return () => window.removeEventListener('keydown', leave)
  }, [closeUp, navigate])
  const elements = station?.elements
  const state = elements && stateAt(elements, utc)
  return (
    <ViewerControls
      globe={globe}
      label="Orbital viewer"
      {...(closeUp
        ? {
            back: { to: '/orbital', label: 'Orbital' },
            maxRate: FOLLOW_RATE,
            toggles: [],
            centerLabel: 'Reset view',
            onCenter:
              state &&
              (() => {
                setPart(null)
                globe?.reset()
              }),
          }
        : {
            toggles,
            centerLabel: 'Follow the ISS',
            centered: following,
            onCenter: state && (() => setFollowing(!following)),
          })}
      readout={
        <>
          <h1>{closeUp ? 'International Space Station' : 'ISS'}</h1>
          {state && <p className="micro">{formatCoordinates(state.latitude, state.longitude)}</p>}
          {state && !closeUp && (orbit || track) && (
            <ul className="orbit-legend" aria-label="Lines on the globe">
              {orbit && (
                <li className="orbit-line">
                  <svg viewBox="0 0 26 4" aria-hidden="true">
                    <path d="M0 2h26" />
                  </svg>
                  Orbit
                </li>
              )}
              {track && (
                <li className="track-line">
                  <svg viewBox="0 0 26 4" aria-hidden="true">
                    <path d="M0 2h26" />
                  </svg>
                  Ground track, times in UTC
                </li>
              )}
            </ul>
          )}
          <div className="orbit-notes">
            {state && closeUp && (
              <StationDetails
                model={model}
                wait={wait}
                part={part}
                onPart={setPart}
                onHint={(id) => globe?.hintPart(id)}
              />
            )}
            {state && !closeUp && (
              <dl className="orbit-facts">
                <div>
                  <dt>Altitude</dt>
                  <dd>{state.altitude.toFixed(0)} km</dd>
                </div>
                <div>
                  <dt>Speed</dt>
                  <dd>{state.speed.toFixed(2)} km/s</dd>
                </div>
              </dl>
            )}
            {!station && !failed && <p className="provenance">Loading orbital data…</p>}
            {state && !closeUp && (
              <div className="visits">
                <Link className="visit" to="/orbital/iss">
                  See it up close <ArrowRight aria-hidden="true" />
                </Link>
                <Link className="visit" to="/orbital/moments">
                  Moments in the sky <ArrowRight aria-hidden="true" />
                </Link>
              </div>
            )}
            {station && elements && state && !closeUp && (
              <p className="provenance">
                Simulation from {station.source} orbital data for {formatEpoch(elements.epoch)},{' '}
                {describeDistance(elements.epoch, utc)}.
              </p>
            )}
            <div role="status">
              {state && Math.abs(utc - elements!.epoch) > AGING_MS && (
                <p className="notice">
                  The orbital data is far from this time, so the position is less accurate.
                </p>
              )}
              {state && !closeUp && following && tooFast && (
                <p className="notice">The camera follows the ISS at up to 1 min per second.</p>
              )}
              {elements && !state && (
                <p className="notice">
                  {isUsable(elements, utc)
                    ? 'The ISS position cannot be calculated from this orbital data.'
                    : clockState.live
                      ? `The orbital data is out of date. It was last valid on ${formatEpoch(elements.epoch + USABLE_MS)}.`
                      : `The ISS position is known only from ${formatEpoch(elements.epoch - USABLE_MS)} to ${formatEpoch(elements.epoch + USABLE_MS)}.`}
                </p>
              )}
              {failed && (
                <p className="notice">
                  The orbital data could not load.
                  <button onClick={onRetry}>Try again</button>
                </p>
              )}
            </div>
          </div>
        </>
      }
    />
  )
}
