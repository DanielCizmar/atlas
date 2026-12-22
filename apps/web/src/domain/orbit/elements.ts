import { json2satrec, SatRecError, type OMMJsonObject, type SatRec } from 'satellite.js'

/** One general perturbations (GP) element set, checked and ready for SGP4. */
export interface Elements {
  /** `satellite:` and the catalogue number, which can have more than five digits. */
  readonly id: string
  readonly name: string
  /** Element epoch in UTC milliseconds. Not the time the record was fetched. */
  readonly epoch: number
  /** Orbital period in milliseconds, from the mean motion. */
  readonly period: number
  readonly record: SatRec
}

const isoUtc = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z?$/

/**
 * Reads an OMM JSON record as CelesTrak and Space-Track publish it. Angles are in degrees and
 * mean motion is in revolutions per day. Throws when a field is missing or out of range.
 */
export function parseElements(value: unknown): Elements {
  if (typeof value !== 'object' || value === null) throw new Error('Orbit record is not an object')
  const omm = value as Record<string, unknown>

  function number(key: string, valid: (n: number) => boolean) {
    const raw = omm[key]
    // Space-Track writes numbers as strings. Number('') would be 0.
    const n = typeof raw === 'number' || (typeof raw === 'string' && raw.trim()) ? Number(raw) : NaN
    if (!Number.isFinite(n) || !valid(n)) throw new Error(`Orbit record has an invalid ${key}`)
    return n
  }
  // CelesTrak omits these. A record that states another convention would be misread.
  function optional(key: string, expected: string) {
    if (omm[key] !== undefined && String(omm[key]) !== expected)
      throw new Error(`Orbit record has an unsupported ${key}`)
  }
  const angle = (n: number) => n >= 0 && n <= 360

  optional('CENTER_NAME', 'EARTH')
  optional('REF_FRAME', 'TEME')
  optional('TIME_SYSTEM', 'UTC')
  optional('MEAN_ELEMENT_THEORY', 'SGP4')
  optional('EPHEMERIS_TYPE', '0')

  const catalogue = number('NORAD_CAT_ID', (n) => Number.isInteger(n) && n > 0 && n < 1e9)
  const text = omm.EPOCH
  const epoch =
    typeof text === 'string' && isoUtc.test(text)
      ? Date.parse(text.endsWith('Z') ? text : text + 'Z')
      : NaN
  if (!Number.isFinite(epoch)) throw new Error('Orbit record has an invalid EPOCH')
  const meanMotion = number('MEAN_MOTION', (n) => n > 0 && n < 18)

  const record = json2satrec({
    OBJECT_NAME: '',
    OBJECT_ID: '',
    ELEMENT_SET_NO: 0,
    NORAD_CAT_ID: catalogue,
    EPOCH: text as string,
    MEAN_MOTION: meanMotion,
    ECCENTRICITY: number('ECCENTRICITY', (n) => n >= 0 && n < 1),
    INCLINATION: number('INCLINATION', (n) => n >= 0 && n <= 180),
    RA_OF_ASC_NODE: number('RA_OF_ASC_NODE', angle),
    ARG_OF_PERICENTER: number('ARG_OF_PERICENTER', angle),
    MEAN_ANOMALY: number('MEAN_ANOMALY', angle),
    BSTAR: number('BSTAR', (n) => Math.abs(n) < 1),
    MEAN_MOTION_DOT: number('MEAN_MOTION_DOT', () => true),
    MEAN_MOTION_DDOT: number('MEAN_MOTION_DDOT', () => true),
  } satisfies OMMJsonObject)
  if (record.error !== SatRecError.None) throw new Error('SGP4 rejected the orbit record')

  return {
    id: `satellite:${catalogue}`,
    name: typeof omm.OBJECT_NAME === 'string' && omm.OBJECT_NAME ? omm.OBJECT_NAME : `${catalogue}`,
    epoch,
    period: 86_400_000 / meanMotion,
    record,
  }
}
