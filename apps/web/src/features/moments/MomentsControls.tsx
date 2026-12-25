import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Play } from 'lucide-react'
import { clock, useClock } from '../../app/clock'
import { useObserver } from '../../app/observer'
import { moonAt } from '../../domain/astronomy/moon'
import { fullMoons, mergeEvents, type CalendarEvent } from '../../domain/moments/calendar'
import {
  countries,
  groundTrackLine,
  orbitLine,
  setCalendarRange,
  setTimeZone,
  useCalendarRange,
  useTimeZone,
  zones,
  type CalendarRange,
} from '../../app/settings'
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
import type { ClockState } from '../../domain/time/clock'
import { nearClockChange, zonedTime, type TimeZone } from '../../domain/time/zone'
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

/** `HH:MM`, with the zone on days when clocks change, because a time can then occur twice. */
function clockTime(utc: number, zone: TimeZone) {
  const at = zonedTime(utc, zone)
  return at.time.slice(0, 5) + (nearClockChange(utc, zone) ? ` ${at.zone}` : '')
}

interface Opened {
  kind: CalendarEvent['kind']
  /** The shown instant: a full Moon, or the highest point of a pass when it was opened. */
  utc: number
  /** Of the elements behind a pass. */
  epoch?: number
  before: ClockState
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
  const range = useCalendarRange()
  const chosenZone = useTimeZone()
  const zone = chosenZone === 'local' ? undefined : chosenZone
  const elements = station?.elements

  const aim = useCallback(() => {
    if (!observer) return globe?.reset()
    const { latitude, longitude } = observer
    if (opened?.kind !== 'pass') return globe?.goTo({ latitude, longitude })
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
  const until = today + Number(range) * day
  const passes = useMemo(
    () => (elements && observer ? findPasses(elements, observer, today, until) : []),
    [elements, observer, today, until],
  )
  const events = useMemo(() => mergeEvents(passes, fullMoons(today, until)), [passes, today, until])
  // Search again around the opened pass, so that it follows new orbital data and a new place.
  const pass = useMemo(() => {
    if (opened?.kind !== 'pass' || !elements || !observer) return
    const { utc } = opened
    const near = findPasses(elements, observer, utc - 20 * 60_000, utc + 20 * 60_000)
    return near.sort(
      (a, b) => Math.abs(a.culmination.utc - utc) - Math.abs(b.culmination.utc - utc),
    )[0]
  }, [opened, elements, observer])

  function open(event: CalendarEvent) {
    const utc = event.kind === 'pass' ? event.pass.culmination.utc : event.start
    setOpened({
      kind: event.kind,
      utc,
      ...(event.kind === 'pass' && { epoch: event.pass.epoch }),
      before: { ...clock.getState(), utc: clock.now() },
    })
    clock.seek(utc)
    clock.pause()
    title.current?.focus({ preventScroll: true })
  }
  const close = useCallback(() => {
    if (!opened) return
    const { before } = opened
    if (before.live) clock.returnToNow()
    else {
      clock.seek(before.utc)
      clock.setRate(before.rate)
      if (!before.paused) clock.play()
    }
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
            {!opened ? 'Moments' : opened.kind === 'pass' ? 'ISS pass' : 'Full Moon'}
          </h1>
          {observer && (
            <p className="micro">{formatCoordinates(observer.latitude, observer.longitude)}</p>
          )}
          <div className="moments">
            {opened ? (
              <>
                <button className="pass-close" onClick={close}>
                  <ArrowLeft aria-hidden="true" /> Calendar
                </button>
                {opened.kind === 'full-moon' && (
                  <FullMoonDetail utc={opened.utc} shown={utc} observer={observer} zone={zone} />
                )}
                {opened.kind === 'pass' && (
                  <p className="notice" role="status">
                    {pass && pass.epoch !== opened.epoch && 'Recalculated from new orbital data.'}
                    {!pass && 'The ISS does not pass over this place at that time.'}
                  </p>
                )}
                {pass && station && elements && observer && (
                  <PassDetail
                    pass={pass}
                    station={station}
                    elements={elements}
                    observer={observer}
                    utc={utc}
                    zone={zone}
                  />
                )}
              </>
            ) : (
              <>
                {!observer && (
                  <>
                    <p>Enter where you are to add the passes of the ISS.</p>
                    <ObserverPanel />
                  </>
                )}
                <div className="notice" role="status">
                  {observer && failed && (
                    <>
                      The orbital data could not load, so passes are missing.
                      <button onClick={onRetry}>Try again</button>
                    </>
                  )}
                  {observer && elements && !passes.some(({ set }) => set.utc > utc) && (
                    <>
                      No ISS passes found. They can be predicted only from{' '}
                      {formatEpoch(elements.epoch - USABLE_MS)} to{' '}
                      {formatEpoch(elements.epoch + USABLE_MS)}, and the ISS never rises near the
                      poles.
                    </>
                  )}
                </div>
                {observer && !station && !failed ? (
                  <p>Loading orbital data…</p>
                ) : (
                  // Shown only once it is whole. Rows would otherwise move under the pointer.
                  <Calendar
                    events={events.filter(({ end }) => end >= utc)}
                    passes={passes.filter(({ set }) => set.utc > utc)}
                    elements={elements}
                    zone={zone}
                    onOpen={open}
                  />
                )}
              </>
            )}
          </div>
        </>
      }
    >
      <ObserverMenu />
    </ViewerControls>
  )
}

function Calendar({
  events,
  passes,
  elements,
  zone,
  onOpen,
}: {
  events: readonly CalendarEvent[]
  passes: readonly Pass[]
  elements: Elements | undefined
  zone: TimeZone
  onOpen: (event: CalendarEvent) => void
}) {
  const [nearMoon, setNearMoon] = useState(false)
  const range = useCalendarRange()
  const chosenZone = useTimeZone()
  const byMoon = nearMoon && passes.length > 0
  const days: { date: string; day: string; events: CalendarEvent[] }[] = []
  for (const event of byMoon ? [] : events) {
    const { date, day } = zonedTime(event.start, zone)
    const last = days.at(-1)
    if (last?.date === date) last.events.push(event)
    else days.push({ date, day, events: [event] })
  }
  const ranked = byMoon ? mergeEvents(rankByMoon(passes), []) : []
  ranked.sort((a, b) =>
    a.kind === 'pass' && b.kind === 'pass' ? a.pass.moon!.separation - b.pass.moon!.separation : 0,
  )
  return (
    <>
      <div className="calendar-options">
        <label>
          Show
          <select
            value={range}
            onChange={(event) => setCalendarRange(event.target.value as CalendarRange)}
          >
            <option value="7">Next week</option>
            <option value="31">Next month</option>
            <option value="366">Next year</option>
          </select>
        </label>
        <label>
          Time zone
          <select value={chosenZone} onChange={(event) => setTimeZone(event.target.value)}>
            {zones.map((name) => (
              <option key={name} value={name}>
                {name === 'local' ? 'Your time' : name.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </label>
      </div>
      {passes.length > 0 && (
        <div className="pass-order" role="group" aria-label="Order">
          <button aria-pressed={!byMoon} onClick={() => setNearMoon(false)}>
            By date
          </button>
          <button aria-pressed={byMoon} onClick={() => setNearMoon(true)}>
            Passes nearest the Moon
          </button>
        </div>
      )}
      {!events.length && <p>Nothing in this time. Choose a longer one.</p>}
      {byMoon && !ranked.length && <p>The Moon is below the horizon during every pass.</p>}
      {days.map(({ date, day, events }) => (
        <section key={date} className="calendar-day" aria-labelledby={`day-${date}`}>
          <h2 id={`day-${date}`}>{day}</h2>
          <EventList events={events} zone={zone} onOpen={onOpen} />
        </section>
      ))}
      {ranked.length > 0 && <EventList dated events={ranked} zone={zone} onOpen={onOpen} />}
      {passes.length > 0 && elements && (
        <p className="provenance">
          Passes can be predicted until {formatEpoch(elements.epoch + USABLE_MS)}. Above the horizon
          does not mean visible: daylight, Earth’s shadow and weather are not considered.
        </p>
      )}
    </>
  )
}

function EventList({
  events,
  zone,
  dated = false,
  onOpen,
}: {
  events: readonly CalendarEvent[]
  zone: TimeZone
  /** Adds the day to every row, for a list that is not in the order of time. */
  dated?: boolean
  onOpen: (event: CalendarEvent) => void
}) {
  return (
    <ul className={dated ? 'pass-list dated' : 'pass-list'}>
      {events.map((event) => (
        <li key={`${event.kind}${event.start}`}>
          <button onClick={() => onOpen(event)}>
            <strong>
              {dated && `${zonedTime(event.start, zone).day.slice(5, -5)}, `}
              {clockTime(event.start, zone)}
            </strong>
            {event.kind === 'full-moon' ? (
              <span className="full-moon">Full Moon</span>
            ) : (
              <PassSummary pass={event.pass} moonAlways={dated} />
            )}
          </button>
        </li>
      ))}
    </ul>
  )
}

function PassSummary({ pass, moonAlways }: { pass: Pass; moonAlways: boolean }) {
  const { culmination, duration, moon } = pass
  return (
    <>
      <span>
        ISS {formatElevation(culmination.elevation)} high in the {compassPoint(culmination.azimuth)}
        , {formatDuration(duration)}
      </span>
      {moon && (moonAlways || moon.kind !== 'apart') && (
        <span className={moon.kind === 'apart' ? 'moon-note' : 'moon-note near'}>
          {moon.kind === 'possible-transit'
            ? 'Possible Moon transit'
            : `${formatSeparation(moon)} from the Moon`}
        </span>
      )}
    </>
  )
}

function FullMoonDetail({
  utc,
  shown,
  observer,
  zone,
}: {
  utc: number
  shown: number
  observer: Observer | null
  zone: TimeZone
}) {
  const at = zonedTime(utc, zone)
  const moon = observer && moonAt(observer, shown)
  const up = moon && moon.elevation > 0
  return (
    <div className="pass-detail">
      <p>
        {at.day}, <strong>{at.time.slice(0, 5)}</strong> {at.zone}
      </p>
      {observer && up && <SkyChart observer={observer} utc={shown} />}
      {moon && (
        <p className="pass-points">
          {up
            ? `The Moon is ${formatElevation(moon.elevation)} high at ${formatAzimuth(moon.azimuth)} at the shown time.`
            : 'The Moon is below the horizon at the shown time.'}
        </p>
      )}
      <p>The Moon is then opposite the Sun. It looks full all night, whatever the exact minute.</p>
      <p className="provenance">
        Calculated, to the minute.
        {moon && ` Distance ${Math.round(moon.distance).toLocaleString('en-GB')} km.`}
      </p>
    </div>
  )
}

function PassDetail({
  pass,
  station,
  elements,
  observer,
  utc,
  zone,
}: {
  pass: Pass
  station: Station
  elements: Elements
  observer: Observer
  utc: number
  zone: TimeZone
}) {
  const [replaying, setReplaying] = useState(false)
  const { state } = useClock()
  const { rise, culmination, set, moon } = pass
  const start = zonedTime(rise.utc, zone)
  const timeOf = (utc: number) => zonedTime(utc, zone).time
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
      <p>
        {start.day}, times in {start.zone}
      </p>
      <SkyChart observer={observer} flight={{ pass, elements }} utc={utc} />
      <ol className="pass-points" aria-label="Course of the pass">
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
      <p>
        {moon ? <MoonText moon={moon} at={timeOf(moon.utc)} /> : 'The Moon is below the horizon.'}
      </p>
      <p className="provenance">
        Simulation from {station.source} orbital data for {formatEpoch(pass.epoch)},{' '}
        {describeDistance(pass.epoch, culmination.utc)}. The clock and the times on the globe are in
        UTC. Predicted times are within about {Math.ceil(pass.uncertainty / 1000)} s unless the ISS
        changes its orbit. It may not be visible.
      </p>
    </div>
  )
}

function MoonText({ moon, at }: { moon: MoonApproach; at: string }) {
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
