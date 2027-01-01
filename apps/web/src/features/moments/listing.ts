import type { CalendarEvent } from '../../domain/moments/calendar'
import type { Pass } from '../../domain/moments/passes'
import type { SkyEvent } from '../../domain/moments/skyEvents'
import { nearClockChange, zonedTime, type TimeZone } from '../../domain/time/zone'

const day = 86_400_000

/** `HH:MM`, with the zone on days when clocks change, because a time can then occur twice. */
export function clockTime(utc: number, zone: TimeZone) {
  const at = zonedTime(utc, zone)
  return at.time.slice(0, 5) + (nearClockChange(utc, zone) ? ` ${at.zone}` : '')
}

/** Worth going outside for: the ISS can be seen, or it comes close to the Moon. */
export const isNotable = ({ visible, moon }: Pass) =>
  Boolean(visible) || (moon && moon.kind !== 'apart')

/** An event known to the minute stays until it ends, any other for a day after its peak. */
export const lastShown = (event: SkyEvent) =>
  event.precision === 'minute' ? event.end : event.utc + day

/** When a row takes place: from where the ISS can be seen, or the peak of an event. */
export const listed = (event: CalendarEvent) =>
  event.kind === 'pass' ? (event.pass.visible?.start ?? event.start) : event.utc
