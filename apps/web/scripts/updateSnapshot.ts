import { isUsable } from '../src/domain/orbit/orbit.ts'
import { parseSnapshot } from '../src/domain/orbit/snapshot.ts'

const iss = 'satellite:25544'
const url = 'https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=JSON'
/** CelesTrak updates every two hours and asks for one download per update. */
const MIN_AGE_MS = 2 * 3_600_000

/**
 * Returns the new file contents, or nothing when the previous snapshot is recent enough. Throws
 * on any answer that must not replace it. Never retries: CelesTrak asks automated clients to stop
 * on an error and tell a person, which the failed workflow run does.
 */
export async function updateSnapshot(
  previous: string | undefined,
  now: number,
  request: typeof fetch,
): Promise<string | undefined> {
  const old = readPrevious(previous)
  const age = old ? now - old.fetchedAt : Infinity
  if (age >= 0 && age < MIN_AGE_MS) return

  const response = await request(url, { redirect: 'manual', signal: AbortSignal.timeout(30_000) })
  const body = await response.text()
  if (response.status !== 200)
    throw new Error(`CelesTrak answered ${response.status}: ${body.slice(0, 500)}`)

  const snapshot = {
    data: JSON.parse(body) as unknown,
    meta: { source: 'CelesTrak', url, fetchedAt: new Date(now).toISOString() },
  }
  const station = parseSnapshot(snapshot).satellites.find(({ id }) => id === iss)
  if (!station) throw new Error('CelesTrak returned no record for the ISS')
  if (!isUsable(station, now)) throw new Error('The ISS elements are more than a week from now')
  const known = old?.satellites.find(({ id }) => id === iss)
  if (known && station.epoch < known.epoch)
    throw new Error('The ISS elements are older than the published ones')
  return JSON.stringify(snapshot, null, 2) + '\n'
}

/** A damaged previous file is replaced, not kept. */
function readPrevious(text: string | undefined) {
  if (text === undefined) return
  try {
    return parseSnapshot(JSON.parse(text))
  } catch {
    return
  }
}
