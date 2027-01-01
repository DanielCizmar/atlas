import type { Page } from '@playwright/test'

/** Screens on which the text of a close-up has to fit beside the controls. */
export const phones = [
  [390, 664],
  [360, 640],
  [360, 560],
  [320, 640],
  [740, 300],
  [740, 360],
  [844, 390],
] as const
export const desktops = [
  [1024, 600],
  [1024, 768],
  [1280, 640],
  [1366, 768],
] as const

/** Draws the globe with fewer pixels, for tests that only measure the text around it. */
export const drawLess = (page: Page) =>
  page.addInitScript(() => localStorage.setItem('atlas.quality', 'low'))

/** Pairs of panels that share any area. */
export const overlaps = (page: Page) =>
  page.evaluate(() => {
    const boxes = ['.back', '.readout h1', '.close-up', '.controls', '.timebar'].map(
      (selector) => [selector, document.querySelector(selector)!.getBoundingClientRect()] as const,
    )
    return boxes.flatMap(([a, p], i) =>
      boxes
        .slice(i + 1)
        .filter(
          ([, q]) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom,
        )
        .map(([b]) => `${a} ${b}`),
    )
  })
