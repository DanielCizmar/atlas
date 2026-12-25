import { describe, expect, it } from 'vitest'
import { frameCloseUp } from './closeUp'

const screen = (width: number, height: number) => ({
  width,
  height,
  focal: Math.max(width, height) / (2 * Math.tan(Math.PI / 6)),
})
const pitch = (-22 * Math.PI) / 180
const flat = { width: 195_000, height: 50_000 }
const wide = { width: 312_000, height: 42_000 }
const tall = { width: 120_000, height: 176_000 }

describe('close-up framing', () => {
  it('keeps the usual distance where there is room', () => {
    for (const size of [flat, wide])
      expect(frameCloseUp(size, screen(1920, 1080), pitch, 480_000).range).toBe(480_000)
  })

  it('steps back on small screens until the object fits', () => {
    expect(frameCloseUp(wide, screen(390, 844), pitch, 480_000).range).toBeGreaterThan(700_000)
    expect(frameCloseUp(tall, screen(844, 390), pitch, 480_000).range).toBeGreaterThan(500_000)
  })

  it('moves the object away from the text and the time panel', () => {
    const desktop = frameCloseUp(flat, screen(1366, 768), pitch, 480_000)
    expect(desktop.right).toBeGreaterThan(0)
    expect(desktop.up).toBeGreaterThan(0)
    const phone = frameCloseUp(flat, screen(390, 844), pitch, 480_000)
    // Only the buttons stand beside it there.
    expect(phone.right).toBeLessThan(0)
    expect(phone.up).toBeGreaterThan(0)
    // On its side only the header above it.
    const turned = frameCloseUp(flat, screen(740, 300), pitch, 480_000)
    expect(turned.right).toBeGreaterThan(0)
    expect(turned.up).toBeLessThan(0)
  })
})
