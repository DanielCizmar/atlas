import { expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { modelHeadings } from './models'
import { photos } from './photos'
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

it('credits a photo of every place', () => {
  expect(Object.keys(photos).sort()).toEqual(places.map(({ id }) => id).sort())
  for (const [id, photo] of Object.entries(photos)) {
    expect(photo!.author && photo!.license && photo!.alt, id).toBeTruthy()
    for (const url of [photo!.licenseUrl, photo!.page]) expect(new URL(url).protocol).toBe('https:')
    for (const file of [id, `${id}-small`])
      expect(existsSync(`public/photos/${file}.webp`), file).toBe(true)
  }
})

it('has a file for every 3D model', () => {
  const ids = Object.keys(modelHeadings)
  expect(places.filter(({ modelHeading }) => modelHeading !== undefined)).toHaveLength(ids.length)
  for (const id of ids) expect(existsSync(`public/models/places/${id}.glb`), id).toBe(true)
})
