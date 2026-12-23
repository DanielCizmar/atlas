import { describe, expect, it } from 'vitest'
import { cityLight, cloudCover, gridPosition, imageryDay, tilesAround, tileSpan } from './grid'

describe('tile grid', () => {
  it('places coordinates on the GIBS grid', () => {
    expect(tileSpan(6)).toBe(4.5)
    expect(gridPosition(90, -180, 6)).toEqual({ x: 0, y: 0 })
    expect(gridPosition(0, 0, 6)).toEqual({ x: 40, y: 20 })
    expect(gridPosition(0, 180, 6).x).toBe(0)
  })

  it('lists tiles nearest first and crosses the antimeridian', () => {
    const tiles = tilesAround(0, 179.9, 6, 12)
    expect(tiles[0]!.distance).toBeLessThan(4)
    expect(tiles.some(({ x }) => x === 0)).toBe(true)
    expect(tiles.some(({ x }) => x === 79)).toBe(true)
    expect(tiles.map(({ distance }) => distance)).toEqual(
      tiles.map(({ distance }) => distance).sort((a, b) => a - b),
    )
  })

  it('stays on the map near a pole', () => {
    const rows = tilesAround(88, 0, 6, 10).map(({ y }) => y)
    expect(Math.min(...rows)).toBe(0)
  })
})

describe('satellite pictures', () => {
  it('uses the clock’s day once it is complete', () => {
    const today = Date.parse('2026-12-23T10:00:00Z')
    expect(imageryDay(Date.parse('2026-12-20T05:00:00Z'), today)).toBe('2026-12-20')
    expect(imageryDay(today, today)).toBe('2026-12-21')
    expect(imageryDay(today + 5 * 86_400_000, today)).toBe('2026-12-21')
  })

  it('tells clouds from sea, forest, desert and missing data', () => {
    expect(cloudCover(0, 0, 0)).toBe(0)
    expect(cloudCover(245, 245, 245)).toBe(255)
    expect(cloudCover(12, 28, 58)).toBeLessThan(5)
    expect(cloudCover(40, 60, 30)).toBeLessThan(5)
    expect(cloudCover(205, 180, 140)).toBeLessThan(20)
  })

  it('tells city lights from unlit land', () => {
    expect(cityLight(8, 12, 60)).toBe(0)
    expect(cityLight(255, 225, 130)).toBeGreaterThan(180)
  })
})
