import {
  Body,
  Ecliptic,
  GeoVector,
  KM_PER_AU,
  MakeTime,
  RotateVector,
  Rotation_EQJ_EQD,
  SiderealTime,
  type AstroTime,
  type Vector as AstroVector,
} from 'astronomy-engine'
import { observerPosition, sightingOf, type Observer, type Sighting } from '../coordinates/observer'
import { MAX_UTC, MIN_UTC } from '../time/clock'

/** The Moon's mean radius in kilometres. */
export const MOON_RADIUS_KM = 1737.4

/** The Moon's centre as seen by an observer. Geometric, without refraction, like any sighting. */
export interface MoonSighting extends Sighting {
  /** Half the apparent width of the disk in degrees, about 0.25 to 0.28. */
  readonly angularRadius: number
  /**
   * How far the Moon is ahead of the Sun in ecliptic longitude, degrees from 0 up to 360: 0 new,
   * 90 first quarter, 180 full, 270 last quarter. Seen from Earth's centre, as in almanacs, so
   * the same for every observer.
   */
  readonly phase: number
  /** Lit part of the disk's area for this observer, 0 to 1. */
  readonly illuminated: number
}

type Vector = readonly [x: number, y: number, z: number]

/** Turns a geocentric J2000 vector in AU to Earth-fixed (ECEF) kilometres. */
function earthFixed(vector: AstroVector, time: AstroTime): Vector {
  const { x, y, z } = RotateVector(Rotation_EQJ_EQD(time), vector)
  const angle = (SiderealTime(time) * Math.PI) / 12
  const cos = Math.cos(angle) * KM_PER_AU
  const sin = Math.sin(angle) * KM_PER_AU
  return [x * cos + y * sin, y * cos - x * sin, z * KM_PER_AU]
}

/**
 * How far the Moon is ahead of the Sun in ecliptic longitude, from their apparent geocentric
 * vectors. Astronomy Engine's own MoonPhase leaves out the Sun's aberration, which makes phases
 * about 40 s later than in almanacs.
 */
const phaseOf = (moon: AstroVector, sun: AstroVector) =>
  (Ecliptic(moon).elon - Ecliptic(sun).elon + 360) % 360

/** The phase alone, as in `MoonSighting`. */
export function moonPhase(utc: number) {
  const time = MakeTime(new Date(utc))
  return phaseOf(GeoVector(Body.Moon, time, true), GeoVector(Body.Sun, time, true))
}

/** The Moon at a UTC instant, or nothing outside the years that the clock supports. */
export function moonAt(observer: Observer, utc: number): MoonSighting | undefined {
  if (!(utc >= MIN_UTC && utc <= MAX_UTC)) return
  const time = MakeTime(new Date(utc))
  const moonVector = GeoVector(Body.Moon, time, true)
  const sunVector = GeoVector(Body.Sun, time, true)
  const moon = earthFixed(moonVector, time)
  const sun = earthFixed(sunVector, time)
  const eye = observerPosition(observer)
  const sighting = sightingOf(observer, moon)
  const toSun = [sun[0] - moon[0], sun[1] - moon[1], sun[2] - moon[2]] as const
  const toEye = [eye[0] - moon[0], eye[1] - moon[1], eye[2] - moon[2]] as const
  // Cosine of the angle between the Sun and the observer at the Moon.
  const cosine =
    (toSun[0] * toEye[0] + toSun[1] * toEye[1] + toSun[2] * toEye[2]) /
    (Math.hypot(...toSun) * sighting.distance)
  return {
    ...sighting,
    angularRadius: (Math.asin(MOON_RADIUS_KM / sighting.distance) * 180) / Math.PI,
    phase: phaseOf(moonVector, sunVector),
    illuminated: Math.min(1, Math.max(0, (1 + cosine) / 2)),
  }
}
