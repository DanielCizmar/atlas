import { moonAt } from '../astronomy/moon'
import { sunDirection } from '../astronomy/sun'
import { sightingOf, type Observer, type Sighting } from '../coordinates/observer'
import type { Elements } from '../orbit/elements'
import { stateAt, USABLE_MS } from '../orbit/orbit'

export interface PassPoint extends Sighting {
  /** UTC milliseconds. */
  readonly utc: number
}

/** The moment in a pass when the satellite is closest to the Moon's centre on the sky. */
export interface MoonApproach {
  readonly utc: number
  /** Degrees between the satellite and the centre of the Moon's disk. */
  readonly separation: number
  /** Half the width of the Moon's disk in degrees. */
  readonly moonRadius: number
  /** How far off the separation can be, in degrees. See `separationError`. */
  readonly uncertainty: number
  /** `possible-transit` when the uncertainty reaches the disk. It is never a promise. */
  readonly kind: 'possible-transit' | 'close' | 'apart'
}

/** The part of a pass that can be seen with the naked eye in a clear sky. */
export interface VisibleSpan {
  /** UTC milliseconds. */
  readonly start: number
  readonly end: number
  /** Highest point while visible. */
  readonly highest: { readonly utc: number; readonly azimuth: number; readonly elevation: number }
}

/** One crossing of the sky above an observer's horizon. Geometric, like every sighting. */
export interface Pass {
  /** Epoch of the elements behind the prediction, UTC milliseconds. */
  readonly epoch: number
  readonly rise: PassPoint
  readonly culmination: PassPoint
  readonly set: PassPoint
  /** Milliseconds from rise to set. */
  readonly duration: number
  /** How far off the times can be, in milliseconds either way. */
  readonly uncertainty: number
  /** Missing when the Moon is below the horizon for the whole pass. */
  readonly moon?: MoonApproach
  /** Null when the satellite is too low, in Earth's shadow or in a bright sky all the time. */
  readonly visible: VisibleSpan | null
}

/** Closer than this, about ten widths of the Moon, counts as a close approach. */
export const CLOSE_DEGREES = 5

const day = 86_400_000
const radians = Math.PI / 180
/** Kilometres per second along the orbit, and of the ground at the equator below it. */
const FLIGHT_SPEED = 7.66
const GROUND_SPEED = 0.465

/**
 * Compared with NASA's ISS trajectory over a week, SGP4 drifts along the orbit by up to 17 km but
 * stays within about 1.1 km sideways. These bounds enclose that comparison. A reboost after the
 * epoch breaks them.
 */
function orbitError(age: number) {
  const days = Math.abs(age) / day
  return { along: 10 + 2.5 * days, across: 0.5 + 0.15 * days }
}

/** A satellite that is early or late crosses the same path, so this shifts times. */
const timeError = (age: number) => (orbitError(age).along / FLIGHT_SPEED) * 1000

/**
 * Being late barely changes how close the satellite comes to the Moon: only by as much as Earth
 * turns meanwhile. That and the sideways error, seen from `distance` kilometres, in degrees.
 */
function separationError(age: number, distance: number) {
  const sideways = orbitError(age).across + (GROUND_SPEED * timeError(age)) / 1000
  return Math.atan2(sideways, distance) / radians
}

/** Angle on the sky between two directions, in degrees. Exact also for tiny angles. */
export function separationOf(
  a: Pick<Sighting, 'azimuth' | 'elevation'>,
  b: Pick<Sighting, 'azimuth' | 'elevation'>,
) {
  const up = Math.sin(((a.elevation - b.elevation) / 2) * radians)
  const around = Math.sin(((a.azimuth - b.azimuth) / 2) * radians)
  const chord =
    up * up + Math.cos(a.elevation * radians) * Math.cos(b.elevation * radians) * around * around
  return (2 * Math.asin(Math.min(1, Math.sqrt(chord)))) / radians
}

/** Where `value` is lowest between two instants, to 10 ms. Expects a single dip. */
function lowest(value: (utc: number) => number, from: number, to: number) {
  const golden = (Math.sqrt(5) - 1) / 2
  let [a, b] = [from, to]
  let c = b - golden * (b - a)
  let d = a + golden * (b - a)
  let [atC, atD] = [value(c), value(d)]
  while (b - a > 10) {
    if (atC < atD) {
      ;[b, d, atD] = [d, c, atC]
      c = b - golden * (b - a)
      atC = value(c)
    } else {
      ;[a, c, atC] = [c, d, atD]
      d = a + golden * (b - a)
      atD = value(d)
    }
  }
  return (a + b) / 2
}

/**
 * Finds every pass that is in progress at some time from `from` up to `to`, in order. The range is
 * cut to the days around the epoch for which the elements are usable. A pass without a known rise
 * or set is left out.
 */
export function findPasses(
  elements: Elements,
  observer: Observer,
  from: number,
  to: number,
): Pass[] {
  const sight = (utc: number): PassPoint | undefined => {
    const state = stateAt(elements, utc)
    return state && { utc, ...sightingOf(observer, state.position) }
  }
  // NaN never compares as higher or lower, so unusable samples end a search.
  const elevation = (utc: number) => sight(utc)?.elevation ?? NaN

  // Elevation has one peak per revolution. About 45 samples of each cannot step over one.
  const step = elements.period / 45
  const start = Math.max(from - elements.period / 2, elements.epoch - USABLE_MS)
  const end = Math.min(to + elements.period / 2, elements.epoch + USABLE_MS)

  /** Walks from the peak until the satellite is below the horizon, then closes in on it. */
  function horizon(peak: number, direction: 1 | -1) {
    let above: number
    let below = peak
    do {
      above = below
      below += (direction * step) / 4
      if (Math.abs(below - peak) > elements.period / 2) return
    } while (elevation(below) > 0)
    if (Number.isNaN(elevation(below))) return
    while (Math.abs(below - above) > 10) {
      const middle = (above + below) / 2
      if (elevation(middle) > 0) above = middle
      else below = middle
    }
    return sight(above)
  }

  const passes: Pass[] = []
  let [before, at] = [NaN, elevation(start)]
  for (let utc = start; utc < end; utc += step) {
    const after = elevation(utc + step)
    if (at > before && at >= after) {
      const peak = lowest((t) => -elevation(t), utc - step, utc + step)
      const culmination = sight(peak)
      const rise = culmination && culmination.elevation > 0 && horizon(peak, -1)
      const set = rise && horizon(peak, 1)
      if (culmination && rise && set && set.utc > from && rise.utc < to) {
        const moon = approach(elements, observer, sight, rise.utc, set.utc)
        passes.push({
          epoch: elements.epoch,
          rise,
          culmination,
          set,
          duration: set.utc - rise.utc,
          uncertainty: timeError(peak - elements.epoch),
          ...(moon && { moon }),
          visible: visibleSpan(elements, observer, rise, culmination, set),
        })
      }
    }
    ;[before, at] = [at, after]
  }
  return passes
}

/** Degrees above the horizon from which a satellite clears haze and most obstacles. */
const VISIBLE_ELEVATION = 10
/** The end of civil twilight, degrees. Around then a satellite as bright as the ISS stands out. */
const DARK_SUN_ELEVATION = -6
const EQUATOR_KM = 6378.137
/** Stretches Earth's polar axis so that the WGS84 ellipsoid becomes a sphere. */
const STRETCH = 1 / (1 - 1 / 298.257223563)
const AU_KM = 149_597_870.7

type Vector = readonly [x: number, y: number, z: number]

/**
 * Whether the centre of the Sun is above the edge of Earth, seen from Earth-fixed kilometres.
 * Earth's shadow is a cylinder behind the WGS84 ellipsoid. Its wall runs through the penumbra,
 * which the ISS crosses in about 10 s, so the light fades around this instant rather than at it.
 * Refraction in the atmosphere is left out.
 */
function isSunlit([x, y, z]: Vector, sun: Vector) {
  const s = [sun[0], sun[1], sun[2] * STRETCH] as const
  const height = z * STRETCH
  const along = (x * s[0] + y * s[1] + height * s[2]) / Math.hypot(...s)
  return along > 0 || x * x + y * y + height * height - along * along > EQUATOR_KM ** 2
}

/** The visible part with the highest point. Parts shorter than 10 s can be missed. */
function visibleSpan(
  elements: Elements,
  observer: Observer,
  rise: PassPoint,
  culmination: PassPoint,
  set: PassPoint,
): VisibleSpan | null {
  if (culmination.elevation < VISIBLE_ELEVATION) return null
  const visible = (utc: number) => {
    const position = stateAt(elements, utc)?.position
    if (!position || sightingOf(observer, position).elevation < VISIBLE_ELEVATION) return false
    const sun = sunDirection(utc)
    if (!isSunlit(position, sun)) return false
    const far = [sun[0] * AU_KM, sun[1] * AU_KM, sun[2] * AU_KM] as const
    return sightingOf(observer, far).elevation <= DARK_SUN_ELEVATION
  }
  /** Closes in on the edge between a visible and a hidden instant, to half a second. */
  const edge = (seen: number, hidden: number) => {
    while (Math.abs(hidden - seen) > 500) {
      const middle = (seen + hidden) / 2
      if (visible(middle)) seen = middle
      else hidden = middle
    }
    return seen
  }
  const times = [culmination.utc]
  for (let utc = rise.utc; utc < set.utc; utc += 10_000) times.push(utc)
  times.push(set.utc)
  times.sort((a, b) => a - b)

  let best: VisibleSpan | null = null
  let start: number | undefined
  // The satellite is at the horizon at both ends, so every part has a hidden instant on each side.
  for (const [i, utc] of times.entries()) {
    const seen = visible(utc)
    if (seen) start ??= edge(utc, times[i - 1] ?? utc)
    if (seen || start === undefined) continue
    const end = edge(times[i - 1]!, utc)
    // Elevation only climbs before the culmination and only falls after it.
    const top = Math.min(end, Math.max(start, culmination.utc))
    const { azimuth, elevation } = sightingOf(observer, stateAt(elements, top)!.position)
    if (!best || elevation > best.highest.elevation)
      best = { start, end, highest: { utc: top, azimuth, elevation } }
    start = undefined
  }
  return best
}

function approach(
  elements: Elements,
  observer: Observer,
  sight: (utc: number) => PassPoint | undefined,
  rise: number,
  set: number,
): MoonApproach | undefined {
  const separation = (utc: number) => {
    const satellite = sight(utc)
    const moon = moonAt(observer, utc)
    return satellite && moon && moon.elevation > 0 ? separationOf(satellite, moon) : Infinity
  }
  const samples = Math.max(4, Math.ceil((set - rise) / 15_000))
  const step = (set - rise) / samples
  let best = rise
  let least = Infinity
  for (let i = 0; i <= samples; i++) {
    const found = separation(rise + i * step)
    if (found < least) [best, least] = [rise + i * step, found]
  }
  if (least === Infinity) return
  const refined = lowest(separation, Math.max(rise, best - step), Math.min(set, best + step))
  const utc = separation(refined) < least ? refined : best
  const closest = separation(utc)
  const moonRadius = moonAt(observer, utc)!.angularRadius
  const uncertainty = separationError(utc - elements.epoch, sight(utc)!.distance)
  return {
    utc,
    separation: closest,
    moonRadius,
    uncertainty,
    kind:
      closest - uncertainty <= moonRadius
        ? 'possible-transit'
        : closest <= CLOSE_DEGREES
          ? 'close'
          : 'apart',
  }
}

/** Passes with the Moon above the horizon, the closest to it first. */
export const rankByMoon = (passes: readonly Pass[]) =>
  passes.filter((pass) => pass.moon).sort((a, b) => a.moon!.separation - b.moon!.separation)
