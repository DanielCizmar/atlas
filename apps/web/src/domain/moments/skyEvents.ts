import {
  AngleBetween,
  Body,
  DefineStar,
  Equator,
  GeoVector,
  Horizon,
  KM_PER_AU,
  MakeTime,
  NextGlobalSolarEclipse,
  NextLunarEclipse,
  Observer as Site,
  ObserverVector,
  RotateVector,
  Rotation_EQJ_ECL,
  SearchGlobalSolarEclipse,
  SearchLunarEclipse,
  SearchMaxElongation,
  SearchRelativeLongitude,
  Seasons,
  Vector,
  VectorObserver,
  type GlobalSolarEclipseInfo,
  type LunarEclipseInfo,
} from 'astronomy-engine'
import { MOON_RADIUS_KM } from '../astronomy/moon'
import type { Observer } from '../coordinates/observer'
import { MAX_UTC, MIN_UTC } from '../time/clock'
import { fullMoons } from './calendar'
import { meteorShowers } from './meteorShowers'

export type SkyEventKind =
  | 'full-moon'
  | 'lunar-eclipse'
  | 'solar-eclipse'
  | 'meteor-shower'
  | 'season'
  | 'opposition'
  | 'elongation'
  | 'conjunction'

export type Planet = 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn'

export interface SkyEvent {
  readonly kind: SkyEventKind
  /** UTC milliseconds. The same as `utc` except for eclipses, which last from `start` to `end`. */
  readonly start: number
  readonly end: number
  /** The peak. */
  readonly utc: number
  /** How well the peak is known, or how much its exact time matters. */
  readonly precision: 'minute' | 'day'
  readonly title: string
  readonly about: string
  readonly target?: 'Moon' | 'Sun' | Planet
  /** What the target meets in a conjunction. */
  readonly beside?: 'Moon' | Planet
  /** Where a solar eclipse is greatest, degrees north and east. */
  readonly place?: { readonly latitude: number; readonly longitude: number }
  /** Where the meteors of a shower seem to come from, J2000 degrees. */
  readonly radiant?: { readonly ra: number; readonly dec: number }
}

export interface Visibility {
  readonly visible: boolean
  readonly text: string
  /** The best time to look from that place, UTC milliseconds. */
  readonly utc?: number
}

const minute = 60_000
const day = 86_400_000
const radians = Math.PI / 180
const EARTH_RADIUS_KM = 6378.137
const SUN_RADIUS_KM = 696_000
/** NASA's value for total phases: the disk without the valleys at its edge, 0.272281 Earth radii. */
const DARK_MOON_KM = 1736.6
const planets = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'] as const
/** Closer pairs than this, in degrees, are listed. */
const CLOSE = 1
/** Nearer to the Sun, in degrees, a pair is lost in twilight. */
const GLARE = 15

const timeOf = (utc: number) => MakeTime(new Date(utc))
const at = (body: Body, utc: number) => GeoVector(body, timeOf(utc), true)
const separation = (a: Body, b: Body, utc: number) => AngleBetween(at(a, utc), at(b, utc))
const instant = (utc: number) => ({ start: utc, end: utc, utc })

/** Where a function that falls and then rises between two instants is smallest. */
function lowest(f: (utc: number) => number, low: number, high: number) {
  while (high - low > minute) {
    const third = (high - low) / 3
    if (f(low + third) < f(high - third)) high -= third
    else low += third
  }
  return Math.round((low + high) / 2)
}

/** Where a function changes sign between two instants. */
function crossing(f: (utc: number) => number, low: number, high: number) {
  const sign = f(low) > 0
  while (high - low > 500) {
    const middle = (low + high) / 2
    if (f(middle) > 0 === sign) low = middle
    else high = middle
  }
  return Math.round((low + high) / 2)
}

function spell(milliseconds: number) {
  const seconds = Math.round(milliseconds / 1000)
  if (seconds >= 600) return `${Math.round(seconds / 60)} min`
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`
}

function lunarEclipse({ kind, peak, obscuration, ...info }: LunarEclipseInfo): SkyEvent {
  const utc = peak.date.getTime()
  const common = {
    kind: 'lunar-eclipse',
    start: utc - info.sd_penum * minute,
    end: utc + info.sd_penum * minute,
    utc,
    precision: 'minute',
    target: 'Moon',
  } as const
  if (kind === 'penumbral')
    return {
      ...common,
      title: 'Penumbral lunar eclipse',
      about:
        info.sd_penum < 60
          ? 'The Moon only grazes the faint outer part of Earth’s shadow. The eye cannot see a difference.'
          : 'The full Moon passes through the faint outer part of Earth’s shadow. The dimming is barely noticeable.',
    }
  if (kind === 'partial')
    return {
      ...common,
      title: 'Partial lunar eclipse',
      about: `Earth’s dark shadow covers up to ${percent(obscuration)} of the Moon’s disk. That part of the eclipse lasts ${spell(info.sd_partial * 2 * minute)}.`,
    }
  return {
    ...common,
    title: 'Total lunar eclipse',
    about: `The whole Moon is in Earth’s dark shadow for ${spell(info.sd_total * 2 * minute)} and usually turns a dim red.`,
  }
}

/** A share that is not all or nothing, never rounded to either. */
const percent = (share: number) => `${Math.min(99, Math.max(1, Math.round(share * 100)))}%`

/** The Moon's shadow axis in relation to Earth's centre, kilometres, J2000 equator. */
function shadow(utc: number) {
  const sun = at(Body.Sun, utc)
  const moon = at(Body.Moon, utc)
  const [x, y, z] = [moon.x - sun.x, moon.y - sun.y, moon.z - sun.z]
  const length = Math.hypot(x, y, z)
  const along = -(moon.x * x + moon.y * y + moon.z * z) / length
  const nearest = [
    (moon.x + (x / length) * along) * KM_PER_AU,
    (moon.y + (y / length) * along) * KM_PER_AU,
    (moon.z + (z / length) * along) * KM_PER_AU,
  ] as const
  // The partial shadow widens behind the Moon.
  const slope = (SUN_RADIUS_KM + MOON_RADIUS_KM) / (length * KM_PER_AU)
  const penumbra = MOON_RADIUS_KM + along * KM_PER_AU * slope
  return { nearest, distance: Math.hypot(...nearest), penumbra }
}

function solarEclipse(info: GlobalSolarEclipseInfo): SkyEvent {
  const utc = info.peak.date.getTime()
  const outside = (at: number) => {
    const { distance, penumbra } = shadow(at)
    return distance - penumbra - EARTH_RADIUS_KM
  }
  const time = timeOf(utc)
  const place = { latitude: info.latitude ?? 0, longitude: info.longitude ?? 0 }
  if (info.latitude === undefined) {
    // The axis misses Earth. The eclipse is greatest at the point of the surface nearest to it.
    const { nearest, distance } = shadow(utc)
    const scale = EARTH_RADIUS_KM / distance / KM_PER_AU
    const [x, y, z] = nearest.map((n) => n * scale) as [number, number, number]
    const { latitude, longitude } = VectorObserver(new Vector(x, y, z, time), false)
    Object.assign(place, { latitude, longitude })
  }
  const common = {
    kind: 'solar-eclipse',
    start: crossing(outside, utc - 5 * 60 * minute, utc),
    end: crossing(outside, utc, utc + 5 * 60 * minute),
    utc,
    precision: 'minute',
    target: 'Sun',
    place,
  } as const
  const site = new Site(place.latitude, place.longitude, 0)
  if (info.kind === 'partial')
    return {
      ...common,
      title: 'Partial solar eclipse',
      about: `The Moon covers part of the Sun, up to ${percent(sunCovered(site, utc).share)} at the best place. Never look at the Sun without an eclipse filter.`,
    }
  const longest = spell(centralDuration(site, utc))
  if (info.kind === 'annular')
    return {
      ...common,
      title: 'Annular solar eclipse',
      about: `The Moon is too far away to cover the whole Sun and leaves a bright ring, for up to ${longest} on a narrow path. Never look at it without an eclipse filter.`,
    }
  return {
    ...common,
    title: 'Total solar eclipse',
    about: `The Moon covers the whole Sun for up to ${longest} on a narrow path. Around it the eclipse is partial and needs an eclipse filter.`,
  }
}

/** How much of the Sun's disk the Moon covers as seen from a place, and how the disks lie. */
function sunCovered(site: Site, utc: number) {
  const time = timeOf(utc)
  const eye = ObserverVector(time, site, false)
  const seen = (body: Body, radius: number) => {
    const { x, y, z } = GeoVector(body, time, true)
    const vector = new Vector(x - eye.x, y - eye.y, z - eye.z, time)
    return { vector, size: Math.asin(radius / KM_PER_AU / vector.Length()) }
  }
  const sun = seen(Body.Sun, SUN_RADIUS_KM)
  const moon = seen(Body.Moon, DARK_MOON_KM)
  const apart = AngleBetween(sun.vector, moon.vector) * radians
  const [a, b] = [sun.size, moon.size]
  /** Positive while one disk lies wholly inside the other. */
  const inside = Math.abs(a - b) - apart
  if (apart >= a + b) return { share: 0, inside }
  if (inside >= 0) return { share: Math.min(1, (b / a) ** 2), inside }
  const u = Math.acos((apart ** 2 + a ** 2 - b ** 2) / (2 * apart * a))
  const v = Math.acos((apart ** 2 + b ** 2 - a ** 2) / (2 * apart * b))
  const area = a ** 2 * (u - Math.sin(2 * u) / 2) + b ** 2 * (v - Math.sin(2 * v) / 2)
  return { share: area / (Math.PI * a ** 2), inside }
}

/** How long the total or ring phase lasts at a place, milliseconds. */
function centralDuration(site: Site, utc: number) {
  const inside = (at: number) => sunCovered(site, at).inside
  if (inside(utc) <= 0) return 0
  return crossing(inside, utc, utc + 15 * minute) - crossing(inside, utc - 15 * minute, utc)
}

const seasons = [
  ['mar_equinox', 'March equinox', 'Day and night are about equally long everywhere. Astronomical spring begins in the north and autumn in the south.'],
  ['jun_solstice', 'June solstice', 'The longest day of the year in the northern hemisphere and the shortest in the southern.'],
  ['sep_equinox', 'September equinox', 'Day and night are about equally long everywhere. Astronomical autumn begins in the north and spring in the south.'],
  ['dec_solstice', 'December solstice', 'The shortest day of the year in the northern hemisphere and the longest in the southern.'],
] as const // prettier-ignore

const toEcliptic = Rotation_EQJ_ECL()
/** The Sun's ecliptic longitude in the fixed J2000 frame, in which showers are catalogued. */
function sunLongitude(utc: number) {
  const { x, y } = RotateVector(toEcliptic, at(Body.Sun, utc))
  return Math.atan2(y, x) / radians
}
const wrap = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180

function showers(year: number): SkyEvent[] {
  const newYear = Date.UTC(year, 0, 1)
  return meteorShowers.map(({ name, longitude, rate, radiant }) => {
    // The Sun moves almost evenly, so a few corrections reach it.
    let utc = newYear + ((((longitude - 280) % 360) + 360) % 360) * 1.0146 * day
    for (let i = 0; i < 5; i++) utc += wrap(longitude - sunLongitude(utc)) * 1.0146 * day
    utc = Math.round(utc)
    const lit = (1 - Math.cos(separation(Body.Moon, Body.Sun, utc) * radians)) / 2
    const moonlight =
      lit > 0.6
        ? ` The Moon is ${Math.round(lit * 100)}% lit and outshines the faint ones while it is up.`
        : lit < 0.25
          ? ' The Moon is thin or new, so its light hardly interferes.'
          : ''
    return {
      kind: 'meteor-shower',
      ...instant(utc),
      precision: 'day',
      title: `${name} meteor shower`,
      about: `Up to about ${rate} meteors an hour under a perfectly dark sky with their origin overhead, usually fewer.${moonlight}`,
      radiant,
    }
  })
}

function oppositions(from: number, to: number) {
  return (['Mars', 'Jupiter', 'Saturn'] as const).flatMap((planet) => {
    const found: SkyEvent[] = []
    for (let start = from; start < to;) {
      const utc = SearchRelativeLongitude(Body[planet], 0, new Date(start)).date.getTime()
      const distance = Math.round(at(Body[planet], utc).Length() * KM_PER_AU * 1e-6)
      found.push({
        kind: 'opposition',
        ...instant(utc),
        precision: 'day',
        title: `${planet} at opposition`,
        about: `Earth passes between the Sun and ${planet}, which is up all night and at its brightest for months. It is ${distance.toLocaleString('en-GB')} million km away.`,
        target: planet,
      })
      start = utc + 100 * day
    }
    return found
  })
}

function elongations(from: number, to: number) {
  return (['Mercury', 'Venus'] as const).flatMap((planet) => {
    const found: SkyEvent[] = []
    for (let start = from; start < to;) {
      const { time, elongation, visibility } = SearchMaxElongation(Body[planet], new Date(start))
      const utc = time.date.getTime()
      found.push({
        kind: 'elongation',
        ...instant(utc),
        precision: 'day',
        title: `${planet} at greatest elongation`,
        about: `${planet} appears ${Math.round(elongation)}° from the Sun, the widest gap of this appearance. Look in the ${visibility === 'evening' ? 'west after sunset' : 'east before sunrise'} for some days around it.`,
        target: planet,
      })
      start = utc + 20 * day
    }
    return found
  })
}

/** Closest approaches in the sky seen from Earth's centre. */
function conjunctions(from: number, to: number): SkyEvent[] {
  // Fixed days, so that every range finds the same events.
  const first = Math.floor(from / day) - 1
  const count = Math.ceil(to / day) + 2 - first
  const names = ['Moon', ...planets] as const
  const tracks = names.map((name) =>
    Array.from({ length: count }, (_, i) => at(Body[name], (first + i) * day)),
  )
  const found: SkyEvent[] = []
  names.forEach((a, i) =>
    names.slice(i + 1).forEach((b, j) => {
      // Mercury is too faint next to the Moon's glare in twilight.
      if (a === 'Moon' && b === 'Mercury') return
      const gaps = tracks[i]!.map((v, k) => AngleBetween(v, tracks[i + 1 + j]![k]!))
      for (let k = 1; k < count - 1; k++) {
        const gap = gaps[k]!
        if (gap > (a === 'Moon' ? 9 : 3) || gap >= gaps[k - 1]! || gap > gaps[k + 1]!) continue
        const middle = (first + k) * day
        const apart = (utc: number) => separation(Body[a], Body[b], utc)
        const utc = lowest(apart, middle - day, middle + day)
        const least = apart(utc)
        const fromSun = separation(Body[b], Body.Sun, utc)
        if (least >= CLOSE || fromSun < GLARE) continue
        const moon = a === 'Moon'
        found.push({
          kind: 'conjunction',
          ...instant(utc),
          precision: 'day',
          title: moon ? `Moon close to ${b}` : `${a} and ${b} close together`,
          about: moon
            ? `The Moon passes less than a degree from ${b}. From part of Earth it covers the planet for a while.`
            : `The two planets appear only ${least.toFixed(1)}° apart${least > 0.45 ? '' : ', less than the width of the Moon'}. In space they are far from each other.`,
          target: b,
          beside: a,
        })
      }
    }),
  )
  return found
}

/**
 * Events in the sky that overlap the time from `from` up to but not including `to`, in the order in
 * which they start. UTC milliseconds, cut to the years that the clock supports.
 */
export function skyEvents(from: number, to: number): SkyEvent[] {
  const low = Math.max(from, MIN_UTC)
  const high = Math.min(to, MAX_UTC)
  if (!(low < high)) return []
  const events: SkyEvent[] = []

  const eclipses: SkyEvent[] = []
  let lunar = SearchLunarEclipse(new Date(low - 2 * day))
  for (; lunar.peak.date.getTime() < high + day; lunar = NextLunarEclipse(lunar.peak))
    eclipses.push(lunarEclipse(lunar))
  for (const utc of fullMoons(low, high))
    if (!eclipses.some((eclipse) => Math.abs(eclipse.utc - utc) < day))
      events.push({
        kind: 'full-moon',
        ...instant(utc),
        precision: 'minute',
        title: 'Full Moon',
        about: 'The Moon is opposite the Sun. It looks full all night, whatever the exact minute.',
        target: 'Moon',
      })
  let solar = SearchGlobalSolarEclipse(new Date(low - 2 * day))
  for (; solar.peak.date.getTime() < high + day; solar = NextGlobalSolarEclipse(solar.peak))
    eclipses.push(solarEclipse(solar))
  events.push(...eclipses)

  const lastYear = new Date(high).getUTCFullYear()
  for (let year = new Date(low).getUTCFullYear(); year <= lastYear; year++) {
    const dates = Seasons(year)
    for (const [key, title, about] of seasons)
      events.push({
        kind: 'season',
        ...instant(dates[key].date.getTime()),
        precision: 'minute',
        title,
        about,
        target: 'Sun',
      })
    events.push(...showers(year))
  }
  // Start early, because a search can miss an event at its very beginning.
  events.push(...oppositions(low - 10 * day, high), ...elongations(low - 10 * day, high))
  events.push(...conjunctions(low, high))
  return events
    .filter(({ start, end }) => end >= low && start < high)
    .sort((a, b) => a.start - b.start)
}

/** Geometric degrees above the horizon. */
function elevationOf(body: Body, site: Site, utc: number) {
  const time = timeOf(utc)
  const { ra, dec } = Equator(body, time, site, true, true)
  return Horizon(time, site, ra, dec).altitude
}

/** The highest point of a body within some hours of an instant, at times that a test allows. */
function highest(
  body: Body,
  site: Site,
  utc: number,
  hours: number,
  allowed: (utc: number) => boolean = () => true,
) {
  let best: { utc: number; elevation: number } | undefined
  for (let at = utc - hours * 60 * minute; at <= utc + hours * 60 * minute; at += 15 * minute) {
    if (!allowed(at)) continue
    const elevation = elevationOf(body, site, at)
    if (!best || elevation > best.elevation) best = { utc: at, elevation }
  }
  return best
}

/**
 * Whether an event can be seen from a place, by geometry alone: no weather, terrain or refraction.
 * Nothing for events that are the same everywhere.
 */
export function visibilityFrom(event: SkyEvent, observer: Observer): Visibility | undefined {
  const site = new Site(observer.latitude, observer.longitude, observer.height)
  const { kind, utc, target } = event
  if (kind === 'season') return
  if (kind === 'solar-eclipse') return solarFrom(event, site)
  if (kind === 'lunar-eclipse') return lunarFrom(event, site)
  if (kind === 'full-moon') {
    const top = highest(Body.Moon, site, utc, 12)!
    if (top.elevation <= 0)
      return { visible: false, text: 'The Moon stays below your horizon around this time.' }
    return {
      visible: true,
      text: `It climbs to ${Math.round(top.elevation)}° above your horizon.`,
      utc: top.utc,
    }
  }
  const dark = (limit: number) => (at: number) => elevationOf(Body.Sun, site, at) < limit
  if (kind === 'meteor-shower') {
    const { ra, dec } = event.radiant!
    DefineStar(Body.Star1, ra / 15, dec, 1000)
    const top = highest(Body.Star1, site, utc, 12, dark(-12))
    if (!top)
      return {
        visible: false,
        text: 'The sky does not get dark at your place at this time of year.',
      }
    const height = Math.round(top.elevation)
    if (height <= 0)
      return { visible: false, text: 'The meteors’ origin stays below your horizon at night.' }
    return {
      visible: true,
      text: `The meteors’ origin climbs to ${height}° above your horizon in the dark${height < 25 ? ', so expect only a few' : ''}.`,
      utc: top.utc,
    }
  }
  const planet = target as Planet
  // The Moon moves on within hours, planets stay close for days.
  const withMoon = event.beside === 'Moon'
  const top = highest(Body[planet], site, utc, withMoon ? 3 : 12, dark(-6))
  if (!top)
    return {
      visible: false,
      text: withMoon
        ? 'At your place it is day when they are closest.'
        : 'The sky does not get dark at your place at this time of year.',
    }
  const height = Math.round(top.elevation)
  const name = event.beside ? 'The pair' : planet
  if (height <= 0)
    return { visible: false, text: `${name} is below your horizon while the sky is dark enough.` }
  return {
    visible: true,
    text: `${name} is up to ${height}° above your horizon while the sky is dark enough${height < 10 ? ', so you need a clear view to the horizon' : ''}.`,
    utc: top.utc,
  }
}

function solarFrom({ start, end }: SkyEvent, site: Site): Visibility {
  let best = { utc: 0, share: 0 }
  let ever = false
  const look = (from: number, to: number, step: number) => {
    for (let at = from; at <= to; at += step) {
      const { share } = sunCovered(site, at)
      if (!share) continue
      ever = true
      if (share > best.share && elevationOf(Body.Sun, site, at) > 0) best = { utc: at, share }
    }
  }
  look(start, end, 2 * minute)
  if (best.share) look(best.utc - 2 * minute, best.utc + 2 * minute, 2000)
  if (!best.share)
    return {
      visible: false,
      text: ever
        ? 'The Sun is below your horizon during the eclipse.'
        : 'The Moon’s shadow misses your place.',
    }
  const { share, inside } = sunCovered(site, best.utc)
  if (inside >= 0)
    return {
      visible: true,
      text: share === 1 ? 'Total from your place.' : 'A ring from your place.',
      utc: best.utc,
    }
  return {
    visible: true,
    text: `Partial from your place, with up to ${percent(share)} of the Sun covered.`,
    utc: best.utc,
  }
}

function lunarFrom({ start, end, utc }: SkyEvent, site: Site): Visibility {
  const up = (at: number) => elevationOf(Body.Moon, site, at) > 0
  let best: number | undefined
  let missed = false
  for (let at = start; at <= end; at += 5 * minute)
    if (!up(at)) missed = true
    else if (best === undefined || Math.abs(at - utc) < Math.abs(best - utc)) best = at
  if (best === undefined)
    return { visible: false, text: 'The Moon is below your horizon during the eclipse.' }
  if (!missed)
    return { visible: true, text: 'The Moon is up during the whole eclipse at your place.', utc }
  return up(utc)
    ? { visible: true, text: 'The Moon is up at the peak, but not during the whole eclipse.', utc }
    : {
        visible: true,
        text: 'Only a part of the eclipse, without the peak, is above your horizon.',
        utc: best,
      }
}
