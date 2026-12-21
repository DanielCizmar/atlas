/** Value for an `<input type="datetime-local">` that holds UTC, minute precision. */
export function toUtcInputValue(utc: number) {
  return new Date(utc).toISOString().slice(0, 16)
}

/** Parses a `datetime-local` value as UTC. Returns null for incomplete input. */
export function fromUtcInputValue(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) return null
  const utc = Date.parse(value + 'Z')
  return Number.isNaN(utc) ? null : utc
}

/** `HH:MM:SS` and `YYYY-MM-DD` in UTC. */
export function utcParts(utc: number) {
  const iso = new Date(utc).toISOString()
  return { date: iso.slice(0, 10), time: iso.slice(11, 19) }
}

/** Local wall time with the zone name, for example `17:27 GMT+1`. */
export function formatLocal(utc: number, timeZone?: string, locale = 'en-GB') {
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(utc)
}

/** For example `Monday, 21 December 2026`, in UTC. */
export function formatLongDate(utc: number, locale = 'en-GB') {
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(utc)
}
