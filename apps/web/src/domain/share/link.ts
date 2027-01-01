import { MAX_UTC, MIN_UTC } from '../time/clock'

/** Increase when a field changes meaning. Older links keep parsing as their own version. */
export const LINK_VERSION = 1

/** Camera altitude limits in kilometres, matching the Earth viewer's zoom range. */
export const MIN_ALTITUDE_KM = 800
export const MAX_ALTITUDE_KM = 60_000

export interface EarthView {
  /** Camera latitude in degrees, −90 to 90. */
  latitude: number
  /** Camera longitude in degrees, −180 to 180. */
  longitude: number
  /** Camera height above the WGS84 ellipsoid in kilometres. */
  altitude: number
}

export interface EarthLink {
  /** A fixed UTC instant in milliseconds, or the viewer's own current time. */
  time: number | 'now'
  view?: EarthView
}

export interface ParsedLink {
  link: EarthLink
  /** Names of fields that were present but invalid, and so were not applied. */
  ignored: string[]
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const wrap = (longitude: number) => ((((longitude + 180) % 360) + 360) % 360) - 180
const round = (value: number, digits: number) => Number(value.toFixed(digits))

/** A UTC instant to the second, such as `2026-12-21T12:00:00Z`. */
export const formatLinkTime = (utc: number) =>
  new Date(Math.floor(utc / 1000) * 1000).toISOString().replace('.000Z', 'Z')

/** Requires an explicit UTC instant, so that a link means the same thing in every time zone. */
export function parseLinkTime(text: string | null) {
  const utc = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/.test(text ?? '')
    ? Date.parse(text!)
    : NaN
  return utc >= MIN_UTC && utc <= MAX_UTC ? utc : undefined
}

/**
 * Query string for an Earth scene, such as `v=1&t=2026-12-21T12:00:00Z&at=27.00,28.00,12000`.
 * Time is kept to the second, position to 0.01° and altitude to 1 km.
 */
export function encodeEarthLink({ time, view }: EarthLink) {
  const params = new URLSearchParams({ v: String(LINK_VERSION) })
  params.set('t', time === 'now' ? 'now' : formatLinkTime(time))
  if (view) {
    const latitude = clamp(view.latitude, -90, 90).toFixed(2)
    const longitude = wrap(view.longitude).toFixed(2)
    const altitude = Math.round(clamp(view.altitude, MIN_ALTITUDE_KM, MAX_ALTITUDE_KM))
    params.set('at', `${latitude},${longitude},${altitude}`)
  }
  return params.toString().replaceAll('%3A', ':').replaceAll('%2C', ',')
}

/** Reads a link leniently: invalid fields are dropped and reported, valid ones are bounded. */
export function parseEarthLink(search: string): ParsedLink {
  const params = new URLSearchParams(search)
  const ignored: string[] = []
  const link: EarthLink = { time: 'now' }
  const version = params.get('v')
  if (version !== null && version !== String(LINK_VERSION)) {
    // A newer link may use these names differently. Open the current scene instead.
    return { link, ignored: params.has('t') || params.has('at') ? ['v'] : [] }
  }

  const time = params.get('t')
  if (time !== null && time !== 'now') {
    const utc = parseLinkTime(time)
    if (utc === undefined) ignored.push('t')
    else link.time = utc
  }

  const at = params.get('at')
  if (at !== null) {
    const parts = at.split(',')
    const numbers = parts.map((part) => (/^-?\d+(\.\d+)?$/.test(part.trim()) ? Number(part) : NaN))
    const [latitude, longitude, altitude] = numbers
    if (
      parts.length === 3 &&
      latitude !== undefined &&
      longitude !== undefined &&
      altitude !== undefined &&
      numbers.every(Number.isFinite) &&
      Math.abs(latitude) <= 90
    ) {
      link.view = {
        latitude: round(latitude, 4),
        longitude: round(wrap(longitude), 4),
        altitude: clamp(altitude, MIN_ALTITUDE_KM, MAX_ALTITUDE_KM),
      }
    } else ignored.push('at')
  }
  return { link, ignored }
}
