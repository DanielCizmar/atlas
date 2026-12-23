import {
  Body,
  EquatorFromVector,
  GeoVector,
  MakeTime,
  RotateVector,
  Rotation_EQJ_EQD,
  SiderealTime,
} from 'astronomy-engine'

/** Earth-fixed (ECEF) unit vector. */
export type Direction = readonly [x: number, y: number, z: number]

/** Point where the Sun is at the zenith, WGS84 degrees, longitude in [-180, 180). */
export interface Subsolar {
  latitude: number
  longitude: number
}

const radians = Math.PI / 180
const wrap = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180

/**
 * Apparent geocentric Sun at a UTC instant. Latitude equals the declination of date, which is
 * also the geodetic latitude whose ellipsoid normal points at the Sun. Longitude is the Sun's
 * right ascension minus Greenwich apparent sidereal time.
 */
export function subsolarPoint(utc: number): Subsolar {
  const time = MakeTime(new Date(utc))
  const ofDate = RotateVector(Rotation_EQJ_EQD(time), GeoVector(Body.Sun, time, true))
  const { ra, dec } = EquatorFromVector(ofDate)
  return { latitude: dec, longitude: wrap((ra - SiderealTime(time)) * 15) }
}

/** Unit vector from Earth's centre towards the Sun in the Earth-fixed frame. */
export function sunDirection(utc: number): Direction {
  const { latitude, longitude } = subsolarPoint(utc)
  const lat = latitude * radians
  const lon = longitude * radians
  return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)]
}

/** Sine of the Sun's elevation above the horizon at a place, in degrees north and east. */
export function sunHeight(utc: number, latitude: number, longitude: number) {
  const [x, y, z] = sunDirection(utc)
  const lat = latitude * radians
  const lon = longitude * radians
  return Math.cos(lat) * (x * Math.cos(lon) + y * Math.sin(lon)) + Math.sin(lat) * z
}

/** The next time when the Sun is two hours short of its highest point over a longitude. */
export function nextMorning(utc: number, longitude: number) {
  const ahead = subsolarPoint(utc).longitude - (longitude + 30)
  return utc + ((((ahead % 360) + 360) % 360) / 15) * 3_600_000
}

/** Spherical interpolation between unit vectors, `t` from 0 (a) to 1 (b). */
export function blendDirections(a: Direction, b: Direction, t: number): Direction {
  const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))
  if (t <= 0) return a
  if (t >= 1) return b
  if (dot > 0.9999) return a
  // Opposite vectors have no unique great circle. Turn through the axis closest to +z.
  let target = b
  let angle = Math.acos(dot)
  if (dot < -0.9999) {
    const pole: Direction = Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]
    const along = pole[0] * a[0] + pole[1] * a[1] + pole[2] * a[2]
    const side: Direction = [pole[0] - along * a[0], pole[1] - along * a[1], pole[2] - along * a[2]]
    const length = Math.hypot(...side)
    target = [side[0] / length, side[1] / length, side[2] / length]
    angle = Math.PI / 2
    t *= 2
    if (t > 1) return blendDirections(target, b, t - 1)
  }
  const sin = Math.sin(angle)
  const wa = Math.sin((1 - t) * angle) / sin
  const wb = Math.sin(t * angle) / sin
  return [wa * a[0] + wb * target[0], wa * a[1] + wb * target[1], wa * a[2] + wb * target[2]]
}
