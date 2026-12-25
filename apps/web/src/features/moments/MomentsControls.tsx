import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Play } from 'lucide-react'
import { clock, useClock } from '../../app/clock'
import { useObserver } from '../../app/observer'
import { countries, groundTrackLine, orbitLine } from '../../app/settings'
import {
  compassPoint,
  formatAzimuth,
  formatCoordinates,
  formatElevation,
} from '../../domain/coordinates/format'
import type { Observer } from '../../domain/coordinates/observer'
import { findPasses, rankByMoon, type MoonApproach, type Pass } from '../../domain/moments/passes'
import type { Elements } from '../../domain/orbit/elements'
import { describeDistance, formatEpoch } from '../../domain/orbit/format'
import { USABLE_MS } from '../../domain/orbit/orbit'
import { utcParts } from '../../domain/time/format'
import type { Globe } from '../../scenes/globe/createGlobe'
import { ObserverMenu, ObserverPanel } from '../observer/ObserverMenu'
import type { Station } from '../orbital/useStation'
import { ViewerControls } from '../viewer/ViewerControls'
import { SkyChart } from './SkyChart'

const day = 86_400_000
/** From here the whole ground track of a pass is in view around the observer. */
const PASS_ALTITUDE_KM = 9000
/** On phones the text covers the lower half, so a pass is framed above it, in degrees. */
const PHONE_SHIFT = 16
const stacked = window.matchMedia('(max-width: 760px) and (min-height: 521px)')
/** Each second shows a minute, so a pass takes about six seconds. */
const REPLAY_RATE = 60

const toggles = [
  ['Orbit', orbitLine],
  ['Ground track', groundTrackLine],
  ['Country names', countries.orbital.names],
  ['Country borders', countries.orbital.outlines],
] as const

const timeOf = (utc: number) => utcParts(utc).time
/** For example `22 Dec, 17:05`. */
const shortTime = (utc: number) => formatEpoch(utc).replace(' UTC', '')

interface Opened {
  /** Culmination when the pass was opened. New orbital data can move it by seconds. */
  utc: number
  epoch: number
  /** Where to return the clock, or nothing for the current time. */
  before: number | null
}

interface Props {
  globe: Globe | null
  station: Station | undefined
  failed: boolean
  onRetry: () => void
}

export function MomentsControls({ globe, station, failed, onRetry }: Props) {
  const { utc } = useClock()
  const observer = useObserver()
  const [opened, setOpened] = useState<Opened | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const elements = station?.elements

  const aim = useCallback(() => {
    if (!observer) return globe?.reset()
    const { latitude, longitude } = observer
    if (!opened) return globe?.goTo({ latitude, longitude })
    globe?.goTo({
      latitude: stacked.matches ? Math.max(-89, latitude - PHONE_SHIFT) : latitude,
      longitude,
      altitude: PASS_ALTITUDE_KM,
    })
  }, [globe, observer, opened])
  useEffect(() => {
    if (!globe || !observer) return
    globe.showObserver(observer)
    return () => globe.showObserver(null)
  }, [globe, observer])
  useEffect(() => {
    if (observer) aim()
  }, [observer, aim])

  const today = Math.floor(utc / day) * day
  const passes = useMemo(
    () => (elements && observer ? findPasses(elements, observer, today, today + 8 * day) : []),
    [elements, observer, today],
  )
  // Search again around the opened pass, so that it follows new orbital data and a new place.
  const pass = useMemo(() => {
    if (!opened || !elements || !observer) return
    const { utc } = opened
    const near = findPasses(elements, observer, utc - 20 * 60_000, utc + 20 * 60_000)
    return near.sort(
      (a, b) => Math.abs(a.culmination.utc - utc) - Math.abs(b.culmination.utc - utc),
    )[0]
  }, [opened, elements, observer])

  function open(next: Pass) {
    setOpened({
      utc: next.culmination.utc,
      epoch: next.epoch,
      before: clock.getState().live ? null : clock.now(),
    })
    clock.seek(next.culmination.utc)
    clock.pause()
    title.current?.focus({ preventScroll: true })
  }
  const close = useCallback(() => {
    if (!opened) return
    if (opened.before === null) clock.returnToNow()
    else clock.seek(opened.before)
    setOpened(null)
    title.current?.focus({ preventScroll: true })
  }, [opened])
  useEffect(() => {
    if (!opened) return
    const leave = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (document.querySelector('dialog[open], .popover-panel')) return
      close()
    }
    window.addEventListener('keydown', leave)
    return () => window.removeEventListener('keydown', leave)
  }, [opened, close])

  return (
    <ViewerControls
      globe={globe}
      label="Moments viewer"
      toggles={toggles}
      centerLabel={observer ? 'Centre on the observer' : 'Reset view'}
      onCenter={aim}
      readout={
        <>
          <h1 ref={title} tabIndex={-1}>
            {opened ? 'ISS pass' : observer ? 'ISS passes' : 'Moments'}
          </h1>
          {observer && (
            <p className="micro">{formatCoordinates(observer.latitude, observer.longitude)}</p>
          )}
          <div className="moments">
            {!observer ? (
              <>
                <p>Enter where you are to see when the ISS passes over.</p>
                <ObserverPanel />
              </>
            ) : failed ? (
              <p className="notice" role="status">
                The orbital data could not load.
                <button onClick={onRetry}>Try again</button>
              </p>
            ) : !station || !elements ? (
              <p>Loading orbital data…</p>
            ) : opened ? (
              <>
                <button className="pass-close" onClick={close}>
                  <ArrowLeft aria-hidden="true" /> All passes
                </button>
                <p className="notice" role="status">
                  {pass && pass.epoch !== opened.epoch && 'Recalculated from new orbital data.'}
                  {!pass && 'The ISS does not pass over this place at that time.'}
                </p>
                {pass && (
                  <PassDetail
                    pass={pass}
                    station={station}
                    elements={elements}
                    observer={observer}
                    utc={utc}
                  />
                )}
              </>
            ) : (
              <PassList
                passes={passes.filter(({ set }) => set.utc > utc)}
                elements={elements}
                onOpen={open}
              />
            )}
          </div>
        </>
      }
    >
      <ObserverMenu />
    </ViewerControls>
  )
}

function PassList({
  passes,
  elements,
  onOpen,
}: {
  passes: readonly Pass[]
  elements: Elements
  onOpen: (pass: Pass) => void
}) {
  const [byMoon, setByMoon] = useState(false)
  const shown = byMoon ? rankByMoon(passes) : passes
  const first = formatEpoch(elements.epoch - USABLE_MS)
  const last = formatEpoch(elements.epoch + USABLE_MS)
  if (!passes.length)
    return (
      <p className="notice" role="status">
        No passes found. They can be predicted only from {first} to {last}, and the ISS never rises
        near the poles.
      </p>
    )
  return (
    <>
      <div className="pass-order" role="group" aria-label="Order">
        <button aria-pressed={!byMoon} onClick={() => setByMoon(false)}>
          Next first
        </button>
        <button aria-pressed={byMoon} onClick={() => setByMoon(true)}>
          Closest to the Moon
        </button>
      </div>
      {!shown.length && <p>The Moon is below the horizon during every pass.</p>}
      <ul className="pass-list" aria-label="ISS passes, times in UTC">
        {shown.map((pass) => (
          <li key={pass.culmination.utc}>
            <button onClick={() => onOpen(pass)}>
              <strong>{shortTime(pass.rise.utc)}</strong>
              <span>
                {formatElevation(pass.culmination.elevation)} high in the{' '}
                {compassPoint(pass.culmination.azimuth)}, {formatDuration(pass.duration)}
              </span>
              {pass.moon && (byMoon || pass.moon.kind !== 'apart') && (
                <span className={pass.moon.kind === 'apart' ? 'moon-note' : 'moon-note near'}>
                  {pass.moon.kind === 'possible-transit'
                    ? 'Possible Moon transit'
                    : `${formatSeparation(pass.moon)} from the Moon`}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="provenance">
        Times in UTC, predicted until {last}. Above the horizon does not mean visible: daylight,
        Earth’s shadow and weather are not considered.
      </p>
    </>
  )
}

function PassDetail({
  pass,
  station,
  elements,
  observer,
  utc,
}: {
  pass: Pass
  station: Station
  elements: Elements
  observer: Observer
  utc: number
}) {
  const [replaying, setReplaying] = useState(false)
  const { state } = useClock()
  const { rise, culmination, set, moon } = pass
  // Any other use of the clock ends the replay, and so does the end of the pass.
  const running = replaying && !state.paused && state.rate === REPLAY_RATE
  useEffect(() => {
    if (!running || utc < set.utc) return
    clock.pause()
    clock.seek(set.utc)
  }, [running, utc, set.utc])

  function replay() {
    clock.seek(rise.utc)
    clock.setRate(REPLAY_RATE)
    clock.play()
    setReplaying(true)
  }
  return (
    <div className="pass-detail">
      <SkyChart elements={elements} observer={observer} pass={pass} utc={utc} />
      <ol className="pass-points" aria-label={`${shortTime(rise.utc)}, times in UTC`}>
        <li>
          <time dateTime={new Date(rise.utc).toISOString()}>{timeOf(rise.utc)}</time>
          Rises at {formatAzimuth(rise.azimuth)}
        </li>
        <li>
          <time dateTime={new Date(culmination.utc).toISOString()}>{timeOf(culmination.utc)}</time>
          {formatElevation(culmination.elevation)} high at {formatAzimuth(culmination.azimuth)}
        </li>
        <li>
          <time dateTime={new Date(set.utc).toISOString()}>{timeOf(set.utc)}</time>
          Sets at {formatAzimuth(set.azimuth)}
        </li>
      </ol>
      <button className="replay" onClick={replay}>
        <Play aria-hidden="true" /> Replay the pass
      </button>
      <p>{moon ? <MoonText moon={moon} /> : 'The Moon is below the horizon.'}</p>
      <p className="provenance">
        Simulation from {station.source} orbital data for {formatEpoch(pass.epoch)},{' '}
        {describeDistance(pass.epoch, culmination.utc)}. Times in UTC, within about{' '}
        {Math.ceil(pass.uncertainty / 1000)} s unless the ISS changes its orbit. It may not be
        visible.
      </p>
    </div>
  )
}

function MoonText({ moon }: { moon: MoonApproach }) {
  const at = timeOf(moon.utc)
  if (moon.kind === 'possible-transit')
    return (
      <>
        <strong>Possible Moon transit at {at}.</strong> Predicted {formatSeparation(moon)} from the
        Moon’s centre. Its edge is at {moon.moonRadius.toFixed(2)}°.
      </>
    )
  return (
    <>
      Closest to the Moon at {at}, {formatSeparation(moon)} from its centre.
      {moon.kind === 'close' && ' It misses the disk.'}
    </>
  )
}

/** The uncertainty matters only near the disk. */
function formatSeparation({ kind, separation, uncertainty }: MoonApproach) {
  if (kind === 'apart') return `${Math.round(separation)}°`
  return `${separation.toFixed(2)}° ± ${(Math.ceil(uncertainty * 100) / 100).toFixed(2)}°`
}

function formatDuration(duration: number) {
  const minutes = Math.round(duration / 60_000)
  return minutes ? `${minutes} min` : 'under 1 min'
}
