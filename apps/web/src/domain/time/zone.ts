/** An IANA name such as `Europe/Prague`, or nothing for the browser's own zone. */
export type TimeZone = string | undefined

export interface ZonedTime {
  /** `YYYY-MM-DD` in the zone, so events can be grouped by day. */
  readonly date: string
  /** For example `Fri, 25 Dec 2026`. */
  readonly day: string
  /** `HH:MM:SS`, 24-hour. */
  readonly time: string
  /** Abbreviation or offset at that instant, such as `CET`, `CEST` or `GMT+5:30`. */
  readonly zone: string
}

const formats = new Map<TimeZone, Intl.DateTimeFormat>()

/** Creating a format is slow, so keep one per zone. */
function formatFor(timeZone: TimeZone) {
  let format = formats.get(timeZone)
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      timeZoneName: 'short',
    })
    formats.set(timeZone, format)
  }
  return format
}

const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')

/** Wall time in a zone, with its daylight saving time at that instant. */
export function zonedTime(utc: number, timeZone: TimeZone): ZonedTime {
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {}
  for (const { type, value } of formatFor(timeZone).formatToParts(utc)) parts[type] = value
  const { year, month, day, weekday, hour, minute, second, timeZoneName } = parts
  return {
    date: `${year}-${month}-${day}`,
    day: `${weekday}, ${Number(day)} ${months[Number(month) - 1]} ${year}`,
    time: `${hour}:${minute}:${second}`,
    zone: timeZoneName!,
  }
}

/** Whether clocks change within half a day, when a wall time alone can mean two instants. */
export const nearClockChange = (utc: number, timeZone: TimeZone) =>
  zonedTime(utc - 43_200_000, timeZone).zone !== zonedTime(utc + 43_200_000, timeZone).zone
