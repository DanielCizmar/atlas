const day = 86_400_000

/** For example `22 Dec, 13:02 UTC`. */
export function formatEpoch(utc: number) {
  const text = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(utc)
  return `${text} UTC`
}

/** How far an epoch is from the shown time, for example `10 hours earlier`. */
export function describeDistance(epoch: number, utc: number) {
  const distance = Math.abs(utc - epoch)
  const [count, unit] =
    distance >= 2 * day
      ? [Math.floor(distance / day), 'day']
      : [Math.floor(distance / 3_600_000), 'hour']
  if (!count) return 'less than an hour away'
  return `${count} ${unit}${count === 1 ? '' : 's'} ${epoch < utc ? 'earlier' : 'later'}`
}
