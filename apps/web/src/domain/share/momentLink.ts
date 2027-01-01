import { isObserver, type Observer } from '../coordinates/observer'
import { skyEvents, type SkyEvent, type SkyEventKind } from '../moments/skyEvents'
import { formatLinkTime, LINK_VERSION, parseLinkTime } from './link'

export type MomentKind = 'iss-pass' | SkyEventKind

/** One opened event of the calendar. */
export interface MomentLink {
  kind: MomentKind
  /** The peak of the event or the highest point of the pass, UTC milliseconds. */
  utc: number
  /** Epoch of the orbital data behind a pass, so that the reader learns when it has changed. */
  epoch?: number
  /** Where the sky is observed. Only with the sender's consent. */
  place?: Observer
}

const kinds: Record<MomentKind, true> = {
  'iss-pass': true,
  'full-moon': true,
  'lunar-eclipse': true,
  'solar-eclipse': true,
  'meteor-shower': true,
  season: true,
  opposition: true,
  elongation: true,
  conjunction: true,
}
const isKind = (value: string | null): value is MomentKind =>
  value !== null && Object.hasOwn(kinds, value)

const day = 86_400_000
const round = (degrees: number) => Math.round(degrees * 100) / 100

/**
 * Query string for an event, such as
 * `v=1&event=iss-pass&t=2026-12-23T17:20:05Z&epoch=2026-12-22T09:56:42Z&from=51.48,0.00`.
 * Times are kept to the second and the place to 0.01°, about 1 km. Its height stays out.
 */
export function encodeMomentLink({ kind, utc, epoch, place }: MomentLink) {
  const params = new URLSearchParams({
    v: String(LINK_VERSION),
    event: kind,
    t: formatLinkTime(utc),
  })
  if (epoch !== undefined) params.set('epoch', formatLinkTime(epoch))
  if (place) params.set('from', `${place.latitude.toFixed(2)},${place.longitude.toFixed(2)}`)
  return params.toString().replaceAll('%3A', ':').replaceAll('%2C', ',')
}

/**
 * Reads a link. Without a known event and time there is nothing to open. An invalid epoch or place
 * is left out and reported, and the event still opens.
 */
export function parseMomentLink(search: string): { link?: MomentLink; ignored: string[] } {
  const params = new URLSearchParams(search)
  const [kind, time] = [params.get('event'), params.get('t')]
  if (kind === null && time === null) return { ignored: [] }
  const version = params.get('v')
  if (version !== null && version !== String(LINK_VERSION)) return { ignored: ['v'] }
  const utc = parseLinkTime(time)
  const ignored = [...(isKind(kind) ? [] : ['event']), ...(utc === undefined ? ['t'] : [])]
  if (!isKind(kind) || utc === undefined) return { ignored }
  const link: MomentLink = { kind, utc }

  if (params.has('epoch')) {
    const epoch = parseLinkTime(params.get('epoch'))
    if (epoch === undefined) ignored.push('epoch')
    else link.epoch = epoch
  }
  const from = params.get('from')
  if (from !== null) {
    const match = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(from)
    const place = match && {
      latitude: round(Number(match[1])),
      longitude: round(Number(match[2])),
      height: 0,
    }
    if (isObserver(place)) link.place = place
    else ignored.push('from')
  }
  return { link, ignored }
}

/** The event in the sky that a link means: the nearest one of its kind within a day. */
export function findLinkedEvent({ kind, utc }: MomentLink): SkyEvent | undefined {
  const away = (event: SkyEvent) => Math.abs(event.utc - utc)
  return skyEvents(utc - 2 * day, utc + 2 * day)
    .filter((event) => event.kind === kind && away(event) < day)
    .sort((a, b) => away(a) - away(b))[0]
}
