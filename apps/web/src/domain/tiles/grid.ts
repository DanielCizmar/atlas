/**
 * NASA GIBS's geographic tile grid. Tiles start at 180° W, 90° N and span 288 degrees divided by
 * a power of two.
 */
export interface Tile {
  x: number
  y: number
}

const DAY = 86_400_000
const radians = Math.PI / 180

/** The width and height of a tile in degrees. */
export const tileSpan = (level: number) => 288 / 2 ** level

/** The tile column and row of a place in degrees, with the position inside the tile as fraction. */
export const gridPosition = (latitude: number, longitude: number, level: number): Tile => ({
  x: ((((longitude + 180) % 360) + 360) % 360) / tileSpan(level),
  y: (90 - latitude) / tileSpan(level),
})

/** Unit vector to the middle of a tile, in Earth-fixed axes. */
export function tileDirection({ x, y }: Tile, level: number) {
  const span = tileSpan(level)
  const latitude = Math.max(-90, 90 - (y + 0.5) * span) * radians
  const longitude = ((x + 0.5) * span - 180) * radians
  return [
    Math.cos(latitude) * Math.cos(longitude),
    Math.cos(latitude) * Math.sin(longitude),
    Math.sin(latitude),
  ] as const
}

/** Whole tiles whose middle lies within `radius` degrees of a place, nearest first. */
export function tilesAround(latitude: number, longitude: number, level: number, radius: number) {
  const span = tileSpan(level)
  const columns = Math.ceil(360 / span)
  const at = tileDirection(
    { x: (longitude + 180) / span - 0.5, y: (90 - latitude) / span - 0.5 },
    level,
  )
  const found: (Tile & { distance: number })[] = []
  const first = Math.max(0, Math.floor((90 - latitude - radius) / span) - 1)
  const last = Math.min(Math.ceil(180 / span) - 1, Math.ceil((90 - latitude + radius) / span) + 1)
  for (let y = first; y <= last; y++)
    for (let x = 0; x < columns; x++) {
      const [a, b, c] = tileDirection({ x, y }, level)
      const distance = Math.acos(Math.min(1, a * at[0] + b * at[1] + c * at[2])) / radians
      if (distance <= radius) found.push({ x, y, distance })
    }
  return found.sort((a, b) => a.distance - b.distance)
}

/**
 * The UTC day whose satellite pictures to show: the clock's own, or the latest that is complete.
 * Pictures of a day arrive until about noon of the next one.
 */
export const imageryDay = (utc: number, today: number) =>
  new Date(Math.min(utc, today - 1.5 * DAY)).toISOString().slice(0, 10)

/** Cloud cover from 1 to 255 in a true-colour picture, or 0 where the picture has no data. */
export function cloudCover(red: number, green: number, blue: number) {
  const brightest = Math.max(red, green, blue)
  if (brightest < 6) return 0
  // Clouds are bright and grey. Deserts are bright too, but warmer.
  const bright = smoothstep(62, 205, Math.min(red, green, blue))
  const warmth = (red - blue) / brightest
  return 1 + Math.round(254 * bright * (1 - smoothstep(0.08, 0.26, warmth)))
}

/** Brightness of city lights in a night picture whose unlit land is blue. */
export const cityLight = (red: number, _green: number, blue: number) =>
  Math.max(0, Math.round(Math.min(255, (red - blue * 0.6 - 12) * 1.25)))

function smoothstep(from: number, to: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
