import { expect, it } from 'vitest'
import { formatAzimuth, formatCoordinates, formatElevation } from './format'

it.each([
  [48.1486, 17.1077, '48.15° N  /  17.11° E'],
  [-33.87, -70.65, '33.87° S  /  70.65° W'],
  [-0.001, -0, '0.00°  /  0.00°'],
  [90, 180, '90.00° N  /  180.00° E'],
])('formats latitude %s and longitude %s', (lat, lon, expected) => {
  expect(formatCoordinates(lat, lon)).toBe(expected)
})

it.each([
  [0, '0° N'],
  [22.6, '23° NE'],
  [213.2, '213° SW'],
  [337.6, '338° N'],
  [359.7, '0° N'],
])('formats azimuth %s', (azimuth, expected) => {
  expect(formatAzimuth(azimuth)).toBe(expected)
})

it.each([
  [41.6, '42°'],
  [-0.3, '0°'],
  [-12.4, '−12°'],
])('formats elevation %s', (elevation, expected) => {
  expect(formatElevation(elevation)).toBe(expected)
})
