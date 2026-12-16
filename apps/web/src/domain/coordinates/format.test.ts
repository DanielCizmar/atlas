import { expect, it } from 'vitest'
import { formatCoordinates } from './format'

it.each([
  [48.1486, 17.1077, '48.15° N  /  17.11° E'],
  [-33.87, -70.65, '33.87° S  /  70.65° W'],
  [-0.001, -0, '0.00°  /  0.00°'],
  [90, 180, '90.00° N  /  180.00° E'],
])('formats latitude %s and longitude %s', (lat, lon, expected) => {
  expect(formatCoordinates(lat, lon)).toBe(expected)
})
