import {
  degreesLat,
  degreesLong,
  eciToEcf,
  eciToGeodetic,
  gstime,
  propagate,
  type PositionAndVelocity,
} from 'satellite.js'
import type { Elements } from './elements'

/** Earth-fixed position in kilometres. */
export type Position = readonly [x: number, y: number, z: number]

export interface OrbitState {
  /** UTC milliseconds. */
  readonly utc: number
  /** WGS84 geodetic degrees, longitude in [-180, 180]. */
  readonly latitude: number
  readonly longitude: number
  /** Kilometres above the WGS84 ellipsoid, not above sea level or terrain. */
  readonly altitude: number
  readonly position: Position
  /** Kilometres per second in the inertial TEME frame, so without Earth's rotation. */
  readonly speed: number
  /** The same velocity along Earth-fixed axes. The direction in which the satellite flies. */
  readonly velocity: Position
}

/** A ground track point: WGS84 degrees, longitude first as in GeoJSON. */
export type TrackPoint = readonly [longitude: number, latitude: number]

/**
 * How far from the epoch positions are offered, in either direction. The ISS stays within about
 * 20 km of NASA's prediction over a week, unless it manoeuvres. The error then keeps growing.
 */
export const USABLE_MS = 7 * 86_400_000

export const isUsable = (elements: Elements, utc: number) =>
  Math.abs(utc - elements.epoch) <= USABLE_MS

/** SGP4 in TEME, or nothing outside the usable window or when propagation fails. */
function propagateTeme(elements: Elements, utc: number): PositionAndVelocity | undefined {
  if (!isUsable(elements, utc)) return
  const state = propagate(elements.record, new Date(utc))
  if (!state || !Number.isFinite(state.position.x + state.velocity.x)) return
  return state
}

/**
 * Calculated position at a UTC instant. TEME turns into the Earth-fixed frame by Greenwich mean
 * sidereal time. UTC stands in for UT1 and polar motion is ignored, which costs under 0.5 km.
 */
export function stateAt(elements: Elements, utc: number): OrbitState | undefined {
  const teme = propagateTeme(elements, utc)
  if (!teme) return
  const sidereal = gstime(new Date(utc))
  const { x, y, z } = eciToEcf(teme.position, sidereal)
  const { latitude, longitude, height } = eciToGeodetic(teme.position, sidereal)
  const { velocity } = teme
  const along = eciToEcf(velocity, sidereal)
  return {
    utc,
    latitude: degreesLat(latitude),
    longitude: degreesLong(longitude),
    altitude: height,
    position: [x, y, z],
    speed: Math.hypot(velocity.x, velocity.y, velocity.z),
    velocity: [along.x, along.y, along.z],
  }
}

/** Evenly spaced instants from `from` to `to`, both included. */
function instants(from: number, to: number, steps: number) {
  return Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps)
}

/**
 * The orbit's shape around `utc`, one revolution centred on it, in the Earth-fixed frame of that
 * single instant. It passes through the satellite and turns with the stars, unlike the ground
 * track. Leaves out samples that cannot be calculated.
 */
export function orbitPath(elements: Elements, utc: number, steps = 180): Position[] {
  const sidereal = gstime(new Date(utc))
  return instants(utc - elements.period / 2, utc + elements.period / 2, steps).flatMap((at) => {
    const teme = propagateTeme(elements, at)
    if (!teme) return []
    const { x, y, z } = eciToEcf(teme.position, sidereal)
    return [[x, y, z] as const]
  })
}

/**
 * Points directly below the satellite between two instants. Starts a new line at the
 * antimeridian, where both lines get a point at 180 degrees, and after a failed sample.
 */
export function groundTrack(
  elements: Elements,
  from: number,
  to: number,
  steps = 180,
): TrackPoint[][] {
  const lines: TrackPoint[][] = []
  let line: TrackPoint[] | undefined
  let last: OrbitState | undefined
  for (const utc of instants(from, to, steps)) {
    const state = stateAt(elements, utc)
    if (!state) {
      line = last = undefined
      continue
    }
    if (!line) lines.push((line = []))
    if (last && Math.abs(state.longitude - last.longitude) > 180) {
      const side = last.longitude > 0 ? 180 : -180
      const before = Math.abs(side - last.longitude)
      const after = Math.abs(-side - state.longitude)
      const t = before + after > 0 ? before / (before + after) : 0
      const latitude = last.latitude + (state.latitude - last.latitude) * t
      line.push([side, latitude])
      lines.push((line = [[-side, latitude]]))
    }
    line.push([state.longitude, state.latitude])
    last = state
  }
  return lines
}
