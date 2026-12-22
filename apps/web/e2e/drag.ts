import type { Page } from '@playwright/test'

/** Drags from the middle of the globe by a number of pixels. */
export async function dragGlobe(page: Page, x: number, y: number) {
  const { width, height } = page.viewportSize()!
  await page.mouse.move(width / 2, height / 2)
  await page.mouse.down()
  await page.mouse.move(width / 2 + x, height / 2 + y, { steps: 10 })
  await page.mouse.up()
}
