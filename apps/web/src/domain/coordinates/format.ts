/** WGS84 angles in decimal degrees, latitude first. */
export function formatCoordinates(latitude: number, longitude: number) {
  function angle(value: number, positive: string, negative: string) {
    const magnitude = Math.abs(value).toFixed(2)
    if (magnitude === '0.00') return '0.00°'
    return `${magnitude}° ${value < 0 ? negative : positive}`
  }
  return `${angle(latitude, 'N', 'S')}  /  ${angle(longitude, 'E', 'W')}`
}
