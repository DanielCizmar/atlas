interface Outline {
  /** Alternating longitude and latitude in degrees. */
  points: Float32Array
  west: number
  east: number
  south: number
  north: number
}

export interface Country {
  name: string
  /** Too small to point at. True when no part spans more than a degree of latitude or so. */
  small: boolean
  outlines: Outline[]
}

const smallest = 1

/** Length of a degree of longitude relative to a degree of latitude. */
const widthAt = (latitude: number) => Math.cos((latitude * Math.PI) / 180)

function decodeOutline(steps: unknown): Outline | undefined {
  if (!Array.isArray(steps) || steps.length < 6 || steps.length % 2) return
  if (!steps.every((step) => Number.isInteger(step))) return
  const points = new Float32Array(steps.length)
  let [x, y, west, east, south, north] = [0, 0, 180, -180, 90, -90]
  for (let i = 0; i < steps.length; i += 2) {
    x += steps[i] as number
    y += steps[i + 1] as number
    const longitude = x / 100
    const latitude = y / 100
    points[i] = longitude
    points[i + 1] = latitude
    west = Math.min(west, longitude)
    east = Math.max(east, longitude)
    south = Math.min(south, latitude)
    north = Math.max(north, latitude)
  }
  return { points, west, east, south, north }
}

/** Reads `[name, rings]` rows written by scripts/countries.py and skips malformed ones. */
export function parseCountries(rows: unknown): Country[] {
  if (!Array.isArray(rows)) return []
  return rows.flatMap((row: unknown) => {
    if (!Array.isArray(row)) return []
    const [name, rings] = row as unknown[]
    if (typeof name !== 'string' || !name || !Array.isArray(rings)) return []
    const outlines = rings.map(decodeOutline).filter((outline) => outline !== undefined)
    const small = outlines.every(
      ({ west, east, south, north }) =>
        north - south < smallest && (east - west) * widthAt((south + north) / 2) < smallest,
    )
    return outlines.length ? [{ name, small, outlines }] : []
  })
}

/** Whether a ray to the east crosses the outline an odd number of times. */
function encloses({ points, west, east, south, north }: Outline, x: number, y: number) {
  if (x < west || x > east || y < south || y > north) return false
  let inside = false
  let px = points[points.length - 2]!
  let py = points[points.length - 1]!
  for (let i = 0; i < points.length; i += 2) {
    const cx = points[i]!
    const cy = points[i + 1]!
    if (cy > y !== py > y && x < ((px - cx) * (y - cy)) / (py - cy) + cx) inside = !inside
    px = cx
    py = cy
  }
  return inside
}

/** The country at a point in degrees. Holes, such as Lesotho in South Africa, belong to others. */
export function countryAt(countries: readonly Country[], longitude: number, latitude: number) {
  return countries.find(
    ({ outlines }) =>
      outlines.filter((outline) => encloses(outline, longitude, latitude)).length % 2 === 1,
  )
}

/**
 * The small country nearest to a point, at most `reach` degrees away. The reach is shorter over
 * another country, `under`, so that Vatican City does not take over central Italy.
 */
export function nearbySmallCountry(
  countries: readonly Country[],
  longitude: number,
  latitude: number,
  reach: number,
  under?: Country,
) {
  if (under?.small) return under
  let limit = Math.min(reach, under ? 0.5 : 1.5)
  let nearest: Country | undefined
  for (const country of countries) {
    if (!country.small) continue
    for (const { west, east, south, north } of country.outlines) {
      const dy = Math.max(south - latitude, 0, latitude - north)
      if (dy > limit) continue
      const turn = Math.abs(longitude - (west + east) / 2) % 360
      const dx = Math.max(Math.min(turn, 360 - turn) - (east - west) / 2, 0) * widthAt(latitude)
      const distance = Math.hypot(dx, dy)
      if (distance > limit) continue
      limit = distance
      nearest = country
    }
  }
  return nearest
}

/** Whether two points join along the map's edge, where the data cuts Russia, Fiji and Antarctica. */
export function isSeam(points: ArrayLike<number>, a: number, b: number) {
  const onEdge = (axis: number, limit: number) =>
    Math.abs(points[a * 2 + axis]!) >= limit && Math.abs(points[b * 2 + axis]!) >= limit
  return onEdge(0, 179.99) || onEdge(1, 89.99)
}
