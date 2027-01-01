import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Play } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import { clock, useClock } from '../../app/clock'
import { setObserver, useObserver } from '../../app/observer'
import { moonAt } from '../../domain/astronomy/moon'
import { mergeEvents, type CalendarEvent } from '../../domain/moments/calendar'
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
import { skyEvents, visibilityFrom, type SkyEvent } from '../../domain/moments/skyEvents'
import type { Elements } from '../../domain/orbit/elements'
import { describeDistance, formatEpoch } from '../../domain/orbit/format'
import { USABLE_MS } from '../../domain/orbit/orbit'
import { findLinkedEvent, parseMomentLink } from '../../domain/share/momentLink'
import type { ClockState } from '../../domain/time/clock'
import { zonedTime, type TimeZone } from '../../domain/time/zone'
import type { Globe } from '../../scenes/globe/createGlobe'
import type { Station } from '../orbital/useStation'
import { ViewerControls } from '../viewer/ViewerControls'
import { clockTime, isNotable, lastShown, listed } from './listing'
import { PlacePrompt } from './PlacePrompt'
import { ShareMoment } from './ShareMoment'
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

interface Opened {
  /** An event in the sky. Without it a pass is open. */
  event?: SkyEvent
  /** The peak of the event, or the highest point of the pass when it was opened. */
  utc: number
  /** Of the elements behind a pass. Links without it cannot tell whether a pass has changed. */
  epoch?: number
  /** From where `utc` is the highest point of the pass. Missing when a link does not say. */
  seenFrom?: Observer
  /** The place in a link. It is shown instead of the user's own, which stays as it is. */
  place?: Observer
  before: ClockState
}

/** Gives back the time that ran before an event stopped it. */
function restoreTime(before: ClockState) {
  if (before.live) return clock.returnToNow()
  clock.seek(before.utc)
  clock.setRate(before.rate)
  if (before.paused) clock.pause()
  else clock.play()
}

/** What a shared link opens, and what the reader should know about it. */
function readLink(search: string): { opened: Opened | null; notice: string } {
  const { link, ignored } = parseMomentLink(search)
  const event = link && link.kind !== 'iss-pass' ? findLinkedEvent(link) : undefined
  if (link && (event || link.kind === 'iss-pass')) {
    const { utc, epoch, place } = link
    return {
      opened: {
        utc: event?.utc ?? utc,
        ...(event && { event }),
        ...(epoch !== undefined && { epoch }),
        ...(place && { place, seenFrom: place }),
        before: { ...clock.getState(), utc: clock.now() },
      },
      notice: ignored.length ? 'A part of this link was invalid and is left out.' : '',
    }
  }
  return {
    opened: null,
    notice: link
      ? 'The event in this link was not found, so here is the calendar.'
      : ignored.length
        ? 'This link is damaged or too new, so here is the calendar.'
        : '',
  }
}

interface Props {
  globe: Globe | null
  station: Station | undefined
  failed: boolean
  onRetry: () => void
}

export function MomentsControls({ globe, station, failed, onRetry }: Props) {
  const { utc } = useClock()
  const own = useObserver()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const [linked] = useState(() => readLink(search))
  const [opened, setOpened] = useState(linked.opened)
  const observer = opened?.place ?? own
  const [notice, setNotice] = useState(linked.notice)
  const title = useRef<HTMLHeadingElement>(null)
  // An event opens at its top, and the calendar comes back where it was left.
  const panel = useRef<HTMLDivElement>(null)
  const left = useRef(0)
  useLayoutEffect(() => {
    panel.current?.scrollTo({ top: opened ? 0 : left.current })
  }, [opened])
  // Leaving for another module while an event is open must not leave the time stopped there.
  const interrupted = useRef<ClockState | null>(null)
  useEffect(
    () => () => {
      if (interrupted.current) restoreTime(interrupted.current)
      interrupted.current = null
    },
    [],
  )
  const range = useCalendarRange()
  const chosenZone = useTimeZone()
  const zone = chosenZone === 'local' ? undefined : chosenZone
  const elements = station?.elements

  const aim = useCallback(() => {
    const spot = opened?.event?.place ?? observer
    if (!spot) return globe?.reset()
    const { latitude, longitude } = spot
    if (!opened || (opened.event && !opened.event.place))
      return globe?.goTo({ latitude, longitude })
    globe?.goTo({
      latitude: stacked.matches ? Math.max(-89, latitude - PHONE_SHIFT) : latitude,
      longitude,
      altitude: PASS_ALTITUDE_KM,
    })
  }, [globe, observer, opened])
  useEffect(() => {
    if (!globe || !observer) return
    globe.showObserver(observer, observer === own ? 'Your place' : 'Place from the link')
    return () => globe.showObserver(null)
  }, [globe, observer, own])
  useEffect(() => {
    if (observer || opened) aim()
  }, [observer, opened, aim])

  const today = Math.floor(utc / day) * day
  const until = today + Number(range) * day
  const passes = useMemo(
    () => (elements && observer ? findPasses(elements, observer, today, until) : []),
    [elements, observer, today, until],
  )
  const sky = useMemo(() => skyEvents(today, until), [today, until])
  // Search again around the opened pass, so that it follows new orbital data and a new place.
  const pass = useMemo(() => {
    if (!opened || opened.event || !elements || !observer) return
    const { utc } = opened
    const near = findPasses(elements, observer, utc - 20 * 60_000, utc + 20 * 60_000)
    return near.sort(
      (a, b) => Math.abs(a.culmination.utc - utc) - Math.abs(b.culmination.utc - utc),
    )[0]
  }, [opened, elements, observer])

  function open(event: CalendarEvent) {
    left.current = panel.current?.scrollTop ?? 0
    const before = { ...clock.getState(), utc: clock.now() }
    interrupted.current = before
    const moment =
      event.kind === 'pass'
        ? {
            utc: event.pass.culmination.utc,
            epoch: event.pass.epoch,
            ...(observer && { seenFrom: observer }),
          }
        : { utc: event.utc, event }
    setOpened({ ...moment, before })
    setNotice('')
    clock.seek(moment.utc)
    clock.pause()
    title.current?.focus({ preventScroll: true })
  }
  // The link has done its work once its event is open. A reload then shows the calendar.
  useEffect(() => {
    if (!search) return
    if (linked.opened) {
      interrupted.current = linked.opened.before
      clock.seek(linked.opened.utc)
      clock.pause()
      title.current?.focus({ preventScroll: true })
    }
    void navigate(pathname, { replace: true })
  }, [search, pathname, navigate, linked])
  const close = useCallback(() => {
    if (!opened) return
    restoreTime(opened.before)
    interrupted.current = null
    setNotice('')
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
      back={{ to: '/orbital', label: 'Orbital' }}
      centerLabel={
        !observer ? 'Reset view' : observer === own ? 'Centre on your place' : 'Centre on the place'
      }
      onCenter={aim}
      readout={
        <>
          <h1 ref={title} tabIndex={-1}>
            {!opened ? 'Moments' : (opened.event?.title ?? 'ISS pass')}
          </h1>
          {observer && (
            <p className="micro place-line">
              {formatCoordinates(observer.latitude, observer.longitude)}
              {!opened && <button onClick={() => setObserver(null)}>Change place</button>}
              {opened?.place && own && (
                <button onClick={() => setOpened({ ...opened, place: undefined })}>
                  Use my place
                </button>
              )}
            </p>
          )}
          <div ref={panel} className="moments">
            <p className="notice" role="status">
              {notice}
            </p>
            {opened ? (
              <>
                <button className="pass-close" onClick={close}>
                  <ArrowLeft aria-hidden="true" /> Calendar
                </button>
                {opened.event && (
                  <EventDetail event={opened.event} shown={utc} observer={observer} zone={zone} />
                )}
                {!opened.event && !observer && <PlacePrompt globe={globe} />}
                {!opened.event && observer && (
                  <div className="notice" role="status">
                    {pass && (
                      <PassChange
                        pass={pass}
                        epoch={opened.epoch}
                        utc={opened.seenFrom === observer ? opened.utc : undefined}
                      />
                    )}
                    {!pass && elements && <MissingPass utc={opened.utc} elements={elements} />}
                    {!elements && !failed && 'Loading orbital data…'}
                    {!elements && failed && (
                      <>
                        The orbital data could not load, so the pass is missing.
                        <button onClick={onRetry}>Try again</button>
                      </>
                    )}
                  </div>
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
                {!observer && <PlacePrompt globe={globe} />}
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
                    sky={sky.filter((event) => event.utc < until && lastShown(event) >= utc)}
                    passes={passes.filter(({ set }) => set.utc > utc)}
                    elements={elements}
                    observer={observer}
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
      {opened && (opened.event || pass) && (
        <ShareMoment
          key={opened.utc}
          moment={
            opened.event
              ? { kind: opened.event.kind, utc: opened.event.utc }
              : { kind: 'iss-pass', utc: pass!.culmination.utc, epoch: pass!.epoch }
          }
          title={opened.event?.title ?? 'ISS pass'}
          observer={observer}
        />
      )}
    </ViewerControls>
  )
}

/** Says when a pass differs from the one that was opened or shared, and by how much. */
function PassChange({
  pass,
  epoch,
  utc,
}: {
  pass: Pass
  epoch: number | undefined
  /** The earlier highest point, if it was for the same place. */
  utc: number | undefined
}) {
  // Links keep whole seconds.
  if (epoch === undefined || Math.abs(pass.epoch - epoch) < 1000) return null
  const shift = utc === undefined ? 0 : Math.round((pass.culmination.utc - utc) / 1000)
  const size = Math.abs(shift)
  return (
    <>
      Recalculated from {pass.epoch > epoch ? 'new' : 'older'} orbital data.
      {size > 1 &&
        ` The highest point is now ${size < 120 ? `${size} s` : `${Math.round(size / 60)} min`} ${shift > 0 ? 'later' : 'earlier'}.`}
    </>
  )
}

function MissingPass({ utc, elements: { epoch } }: { utc: number; elements: Elements }) {
  if (Math.abs(utc - epoch) <= USABLE_MS)
    return 'The ISS does not pass over this place at that time.'
  return `This pass cannot be calculated. The current orbital data cover only ${formatEpoch(epoch - USABLE_MS)} to ${formatEpoch(epoch + USABLE_MS)}.`
}

const views = [
  ['all', 'All'],
  ['iss', 'ISS passes'],
  ['moon', 'ISS near the Moon'],
] as const

function Calendar({
  sky,
  passes,
  elements,
  observer,
  zone,
  onOpen,
}: {
  sky: readonly SkyEvent[]
  passes: readonly Pass[]
  elements: Elements | undefined
  observer: Observer | null
  zone: TimeZone
  onOpen: (event: CalendarEvent) => void
}) {
  const [chosen, setChosen] = useState<(typeof views)[number][0]>('all')
  const range = useCalendarRange()
  const chosenZone = useTimeZone()
  const view = passes.length ? chosen : 'all'
  const events =
    view === 'iss'
      ? mergeEvents(passes, [])
      : view === 'all'
        ? mergeEvents(passes.filter(isNotable), sky)
        : []
  // Meteors fall for weeks around the peak, which is the day that matters.
  events.sort((a, b) => listed(a) - listed(b))
  const days: { date: string; day: string; events: CalendarEvent[] }[] = []
  for (const event of events) {
    const { date, day } = zonedTime(listed(event), zone)
    const last = days.at(-1)
    if (last?.date === date) last.events.push(event)
    else days.push({ date, day, events: [event] })
  }
  const ranked = view === 'moon' ? mergeEvents(rankByMoon(passes), []) : []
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
        <div className="pass-order" role="group" aria-label="Events">
          {views.map(([id, label]) => (
            <button key={id} aria-pressed={view === id} onClick={() => setChosen(id)}>
              {label}
            </button>
          ))}
        </div>
      )}
      {view === 'all' && passes.length > 0 && !passes.some(({ visible }) => visible) && (
        <p>The ISS passes over only by day or in Earth’s shadow for now, so you cannot see it.</p>
      )}
      {view === 'all' && !events.length && <p>Nothing in this time. Choose a longer one.</p>}
      {view === 'moon' && !ranked.length && <p>The Moon is below the horizon during every pass.</p>}
      {days.map(({ date, day, events }) => (
        <section key={date} className="calendar-day" aria-labelledby={`day-${date}`}>
          <h2 id={`day-${date}`}>{day}</h2>
          <EventList events={events} observer={observer} zone={zone} onOpen={onOpen} />
        </section>
      ))}
      {ranked.length > 0 && (
        <EventList dated events={ranked} observer={observer} zone={zone} onOpen={onOpen} />
      )}
      {passes.length > 0 && elements && (
        <p className="provenance">
          Passes can be predicted until {formatEpoch(elements.epoch + USABLE_MS)}. Weather is not
          considered.
        </p>
      )}
    </>
  )
}

function EventList({
  events,
  observer,
  zone,
  dated = false,
  onOpen,
}: {
  events: readonly CalendarEvent[]
  observer: Observer | null
  zone: TimeZone
  /** Adds the day to every row, for a list that is not in the order of time. */
  dated?: boolean
  onOpen: (event: CalendarEvent) => void
}) {
  return (
    <ul className={dated ? 'pass-list dated' : 'pass-list'}>
      {events.map((event) => {
        const utc = listed(event)
        return (
          <li key={`${event.kind}${event.start}`}>
            <button onClick={() => onOpen(event)}>
              <strong>
                {dated && `${zonedTime(utc, zone).day.slice(5, -5)}, `}
                {(event.kind === 'pass' || event.precision === 'minute') && clockTime(utc, zone)}
              </strong>
              {event.kind === 'pass' ? (
                <PassSummary pass={event.pass} moonAlways={dated} />
              ) : (
                <EventSummary event={event} observer={observer} />
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** An eclipse is the one event that many places miss, so its row says so. */
function EventSummary({ event, observer }: { event: SkyEvent; observer: Observer | null }) {
  const missed = useMemo(
    () =>
      observer &&
      event.kind.endsWith('eclipse') &&
      visibilityFrom(event, observer)?.visible === false,
    [event, observer],
  )
  return (
    <>
      <span className="sky-event">{event.title}</span>
      {missed && <span className="moon-note">Not visible from your place</span>}
    </>
  )
}

function PassSummary({ pass, moonAlways }: { pass: Pass; moonAlways: boolean }) {
  const { culmination, duration, moon, visible } = pass
  const { azimuth, elevation } = visible?.highest ?? culmination
  return (
    <>
      <span>
        {visible ? <span className="sky-event">ISS visible, </span> : 'ISS '}
        {formatElevation(elevation)} high in the {compassPoint(azimuth)},{' '}
        {formatDuration(visible ? visible.end - visible.start : duration)}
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

function EventDetail({
  event,
  shown,
  observer,
  zone,
}: {
  event: SkyEvent
  shown: number
  observer: Observer | null
  zone: TimeZone
}) {
  const at = zonedTime(event.utc, zone)
  const moon = event.target === 'Moon' && observer ? moonAt(observer, shown) : undefined
  const up = moon && moon.elevation > 0
  const seen = useMemo(() => observer && visibilityFrom(event, observer), [event, observer])
  return (
    <div className="pass-detail">
      <p>
        {at.day}
        {event.precision === 'minute' && (
          <>
            , <strong>{at.time.slice(0, 5)}</strong> {at.zone}
          </>
        )}
      </p>
      {observer && up && <SkyChart observer={observer} utc={shown} />}
      {moon && (
        <p className="pass-points">
          {up
            ? `The Moon is ${formatElevation(moon.elevation)} high at ${formatAzimuth(moon.azimuth)} at the shown time.`
            : 'The Moon is below the horizon at the shown time.'}
        </p>
      )}
      <p>{event.about}</p>
      {seen && (
        <p>
          {seen.text}
          {seen.utc !== undefined && ` Best at ${clockTime(seen.utc, zone)}.`}
        </p>
      )}
      <p className="provenance">Calculated, to the {event.precision}. Weather is not considered.</p>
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
  // The ISS fades gradually, so seconds would promise too much.
  const [seenFrom, seenTo] = pass.visible
    ? [pass.visible.start, pass.visible.end].map((utc) => timeOf(utc).slice(0, 5))
    : []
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
      <p>
        {pass.visible ? (
          <>
            <strong>
              You can see it{' '}
              {seenFrom === seenTo ? `around ${seenFrom}` : `from ${seenFrom} to ${seenTo}`}
            </strong>{' '}
            if the sky is clear. Look for a bright, steady light that moves.
          </>
        ) : (
          'You cannot see it: it is daylight, or the ISS is low or in Earth’s shadow.'
        )}
      </p>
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
        changes its orbit.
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
