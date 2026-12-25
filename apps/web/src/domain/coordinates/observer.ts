/** A place from which the sky is observed. */
export interface Observer {
  /** WGS84 geodetic degrees, −90 to 90, north positive. */
  readonly latitude: number
  /** Degrees, −180 to 180, east positive. */
  readonly longitude: number
  /** Metres above the WGS84 ellipsoid, not above sea level. The two differ by up to about 100 m. */
  readonly height: number
}

/** Direction and distance to an object as seen by an observer. */
export interface Sighting {
  /**
   * Degrees clockwise from true north, from 0 up to 360. Means little close to the zenith. At a
   * pole, north is the direction that it has when approached along the observer's longitude.
   */
  readonly azimuth: number
  /**
   * Degrees above the plane perpendicular to the ellipsoid's normal, −90 to 90. Purely geometric:
   * without refraction, which lifts objects at the horizon by about 0.5°, terrain or obstacles.
   */
  readonly elevation: number
  /** Kilometres in a straight line. */
  readonly distance: number
}

type Vector = readonly [x: number, y: number, z: number]

export const observerLimits = {
  latitude: [-90, 90],
  longitude: [-180, 180],
  height: [-500, 9000],
} as const satisfies Record<keyof Observer, readonly [number, number]>

const radians = Math.PI / 180
const EQUATOR_KM = 6378.137
const FLATTENING = 1 / 298.257223563
const E2 = FLATTENING * (2 - FLATTENING)

/** The observer in Earth-fixed (ECEF) kilometres. */
export function observerPosition({ latitude, longitude, height }: Observer): Vector {
  const lat = latitude * radians
  const lon = longitude * radians
  const normal = EQUATOR_KM / Math.sqrt(1 - E2 * Math.sin(lat) ** 2)
  const across = (normal + height / 1000) * Math.cos(lat)
  return [
    across * Math.cos(lon),
    across * Math.sin(lon),
    (normal * (1 - E2) + height / 1000) * Math.sin(lat),
  ]
}

/** Where to look for a target given in Earth-fixed (ECEF) kilometres at the same instant. */
export function sightingOf(observer: Observer, target: Vector): Sighting {
  const from = observerPosition(observer)
  const x = target[0] - from[0]
  const y = target[1] - from[1]
  const z = target[2] - from[2]
  const lat = observer.latitude * radians
  const lon = observer.longitude * radians
  const outward = x * Math.cos(lon) + y * Math.sin(lon)
  const east = y * Math.cos(lon) - x * Math.sin(lon)
  const north = z * Math.cos(lat) - outward * Math.sin(lat)
  const up = z * Math.sin(lat) + outward * Math.cos(lat)
  const azimuth = Math.atan2(east, north) / radians
  return {
    // Adding 360 to a tiny negative angle rounds to 360 itself.
    azimuth: azimuth < 0 ? (azimuth + 360) % 360 : azimuth,
    elevation: Math.atan2(up, Math.hypot(east, north)) / radians,
    distance: Math.hypot(x, y, z),
  }
}

/** Reads a plain decimal number. Accepts a decimal comma and a typographic minus. */
function parseNumber(text: string) {
  const plain = text.trim().replace(',', '.').replace('−', '-')
  return /^[+-]?\d+(\.\d+)?$/.test(plain) ? Number(plain) : NaN
}

/** Reads typed coordinates. Returns the observer, or the fields that are not usable. */
export function parseObserver(
  text: Readonly<Record<keyof Observer, string>>,
): { observer: Observer } | { invalid: (keyof Observer)[] } {
  const observer = {
    latitude: parseNumber(text.latitude),
    longitude: parseNumber(text.longitude),
    height: parseNumber(text.height),
  }
  const invalid = (['latitude', 'longitude', 'height'] as const).filter((field) => {
    const [min, max] = observerLimits[field]
    return !(observer[field] >= min && observer[field] <= max)
  })
  return invalid.length ? { invalid } : { observer }
}
