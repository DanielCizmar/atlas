export const HOUR = 3_600_000
export const DAY = 24 * HOUR

/** `day` spans 24 hours with hourly ticks. `month` spans 30 days with daily ticks. */
export type RulerScale = 'day' | 'month'

export interface Tick {
  /** Horizontal position in pixels from the left edge. */
  x: number
  /** 0 minor, 1 labelled, 2 day or month boundary. */
  level: 0 | 1 | 2
  label?: string
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const scaleFor = (rate: number): RulerScale => (rate >= 86400 ? 'month' : 'day')
export const spanOf = (scale: RulerScale) => (scale === 'day' ? DAY : 30 * DAY)
export const stepOf = (scale: RulerScale) => (scale === 'day' ? HOUR : DAY)

/** UTC ticks for a ruler of `width` pixels centred on `utc`. */
export function rulerTicks(utc: number, width: number, scale: RulerScale): Tick[] {
  const span = spanOf(scale)
  const step = stepOf(scale)
  const perMs = width / span
  const ticks: Tick[] = []
  for (let t = Math.floor((utc - span / 2) / step) * step; t <= utc + span / 2; t += step) {
    if (t < utc - span / 2) continue
    const date = new Date(t)
    const x = width / 2 + (t - utc) * perMs
    if (scale === 'day') {
      const hour = date.getUTCHours()
      if (hour === 0)
        ticks.push({ x, level: 2, label: `${date.getUTCDate()} ${months[date.getUTCMonth()]}` })
      else if (hour % 6 === 0)
        ticks.push({ x, level: 1, label: `${String(hour).padStart(2, '0')}:00` })
      else ticks.push({ x, level: 0 })
    } else {
      const day = date.getUTCDate()
      const month = date.getUTCMonth()
      if (day === 1)
        ticks.push({
          x,
          level: 2,
          label: month === 0 ? `Jan ${date.getUTCFullYear()}` : months[month],
        })
      else if (day % 7 === 1) ticks.push({ x, level: 1, label: String(day) })
      else ticks.push({ x, level: 0 })
    }
  }
  return ticks
}
