/** WGS84 angles in decimal degrees, latitude first. */
export function formatCoordinates(latitude: number, longitude: number) {
  function angle(value: number, positive: string, negative: string) {
    const magnitude = Math.abs(value).toFixed(2)
    if (magnitude === '0.00') return '0.00°'
    return `${magnitude}° ${value < 0 ? negative : positive}`
  }
  return `${angle(latitude, 'N', 'S')}  /  ${angle(longitude, 'E', 'W')}`
}

const compass = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const

/** The nearest of eight compass points, such as `SW`. */
export const compassPoint = (azimuth: number) => compass[Math.round(azimuth / 45) % 8]!

/** Whole degrees clockwise from true north and the nearest compass point, such as `213° SW`. */
export function formatAzimuth(azimuth: number) {
  return `${Math.round(azimuth) % 360}° ${compassPoint(azimuth)}`
}

/** Whole degrees above the horizon, with a minus sign below it. */
export function formatElevation(elevation: number) {
  const degrees = Math.round(Math.abs(elevation))
  return `${elevation < 0 && degrees ? '−' : ''}${degrees}°`
}
