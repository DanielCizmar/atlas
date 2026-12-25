import { useCallback, useEffect, useRef, useState } from 'react'
import { Earth, Play, Square } from 'lucide-react'
import { clock, useClock } from '../../app/clock'
import { countries, orbitLine } from '../../app/settings'
import { subsolarPoint } from '../../domain/astronomy/sun'
import { earthToStation, playShots, type Shot } from '../../domain/director/sequence'
import { stateAt } from '../../domain/orbit/orbit'
import { utcParts } from '../../domain/time/format'
import type { Globe } from '../../scenes/globe/createGlobe'
import type { Station } from '../orbital/useStation'
import { ViewerControls } from '../viewer/ViewerControls'

const toggles = [
  ['Orbit', orbitLine],
  ['Country names', countries.orbital.names],
  ['Country borders', countries.orbital.outlines],
] as const

function caption(shot: Shot['id'], station: Station | undefined, utc: number) {
  const state = station && stateAt(station.elements, utc)
  switch (shot) {
    case 'day':
      return 'The day side of Earth'
    case 'dusk':
      return 'Along the edge of night'
    case 'satellite':
      return state
        ? `The International Space Station, ${state.altitude.toFixed(0)} km up`
        : 'The International Space Station'
    case 'approach':
      return state ? `It covers ${state.speed.toFixed(1)} km every second` : ''
    case 'station':
      return station
        ? `109 m across, around Earth every ${Math.round(station.elements.period / 60_000)} minutes`
        : ''
  }
}

interface Props {
  globe: Globe | null
  station: Station | undefined
  failed: boolean
  onRetry: () => void
}

export function DirectorControls({ globe, station, failed, onRetry }: Props) {
  const { utc } = useClock()
  const [shot, setShot] = useState<Shot['id'] | null>(null)
  const [incomplete, setIncomplete] = useState(false)
  const [closeUp, setCloseUp] = useState(false)
  const playButton = useRef<HTMLButtonElement>(null)
  const played = useRef(false)
  const playing = shot !== null

  async function play() {
    if (!globe) return
    // The station would only flicker past at higher speeds.
    if (clock.getState().rate !== 1) clock.setRate(1)
    const now = clock.now()
    played.current = true
    const ending = await playShots(
      earthToStation(subsolarPoint(now), station && stateAt(station.elements, now)),
      globe.perform,
      ({ id }) => setShot(id),
    )
    setShot(null)
    setIncomplete(ending.incomplete)
    setCloseUp(globe.isCloseUp())
  }
  const stop = useCallback(() => globe?.interrupt(), [globe])

  useEffect(() => {
    if (!globe) return
    return () => {
      globe.interrupt()
      globe.showCloseUp(null)
    }
  }, [globe])
  useEffect(() => {
    if (!playing) {
      if (played.current) playButton.current?.focus({ preventScroll: true })
      return
    }
    const leave = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) stop()
    }
    window.addEventListener('keydown', leave)
    return () => window.removeEventListener('keydown', leave)
  }, [playing, stop])

  if (playing)
    return (
      <section className="director-stage" aria-label="Sequence">
        <div>
          <p className="caption" aria-live="polite">
            {caption(shot, station, utc)}
          </p>
          <p className="source">Simulation for {utcParts(utc).time} UTC</p>
        </div>
        <button autoFocus onClick={stop}>
          <Square aria-hidden="true" /> Stop
        </button>
      </section>
    )
  const ready = Boolean(globe && (station || failed))
  return (
    <ViewerControls
      globe={globe}
      label="Director viewer"
      toggles={toggles}
      {...(closeUp && { maxRate: 60 as const })}
      centerLabel="Reset view"
      onCenter={() => globe?.reset()}
      readout={
        <>
          <h1>Director</h1>
          <div className="director-notes">
            <p className="director-intro">
              A flight from the day side of Earth to the International Space Station. Drag or scroll
              to take the camera at any moment.
            </p>
            <div className="director-actions">
              <button
                ref={playButton}
                className="play-sequence"
                disabled={!ready}
                onClick={() => void play()}
              >
                <Play aria-hidden="true" /> Play the flight
              </button>
              {closeUp && (
                <button
                  onClick={() => {
                    globe?.showCloseUp(null)
                    setCloseUp(false)
                    playButton.current?.focus({ preventScroll: true })
                  }}
                >
                  <Earth aria-hidden="true" /> Back to Earth
                </button>
              )}
            </div>
            <div role="status">
              {incomplete && !failed && (
                <p className="notice">
                  The ISS was left out, because its position or model is not available.
                </p>
              )}
              {failed && (
                <p className="notice">
                  The orbital data could not load, so the flight shows only Earth.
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
