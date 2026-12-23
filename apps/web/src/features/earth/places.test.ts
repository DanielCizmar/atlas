import { expect, it } from 'vitest'
import { places } from './places'

it('gives every place its own address, a position and a sourced text', () => {
  expect(new Set(places.map(({ id }) => id)).size).toBe(places.length)
  for (const { id, latitude, longitude, text, source } of places) {
    expect(id).toMatch(/^[a-z-]+$/)
    expect(Math.abs(latitude)).toBeLessThan(90)
    expect(Math.abs(longitude)).toBeLessThanOrEqual(180)
    expect(text.length, id).toBeLessThan(190)
    expect(new URL(source.url).protocol).toBe('https:')
  }
})
