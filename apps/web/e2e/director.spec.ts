import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { dragGlobe } from './drag'

const { elements } = JSON.parse(readFileSync('src/domain/orbit/iss.fixture.json', 'utf8')) as {
  elements: unknown
}
const now = Date.parse('2026-12-22T18:00:00Z')
const captions = {
  day: 'The day side of Earth',
  dusk: 'Along the edge of night',
  satellite: /The International Space Station, 4\d\d km up/,
  approach: /It covers 7\.\d km every second/,
  station: '109 m across, around Earth every 93 minutes',
}

async function arrive(page: Page, time = now) {
  await page.clock.install({ time })
  await page.route('**/data/orbits/stations.json', (route) =>
    route.fulfill({
      json: {
        data: [elements],
        meta: { source: 'CelesTrak', fetchedAt: '2026-12-22T12:00:00Z' },
      },
    }),
  )
  await page.goto('/director')
  await expect(page.locator('.surface.rendered canvas')).toBeVisible()
}
const play = (page: Page) => page.getByRole('button', { name: 'Play the flight' })
const stop = (page: Page) => page.getByRole('button', { name: 'Stop' })
const late = { timeout: 30_000 }

test('flies from Earth to the station and hands over the camera', async ({ page }) => {
  test.setTimeout(90_000)
  await arrive(page)
  await page.locator('.surface canvas').evaluate((el) => el.setAttribute('data-original', 'yes'))
  await play(page).click()
  await expect(stop(page)).toBeFocused()
  await expect(page.getByRole('group', { name: 'Simulation time' })).toHaveCount(0)
  await expect(page.getByText(/Simulation for 18:0\d:\d\d UTC/)).toBeVisible()
  for (const caption of Object.values(captions))
    await expect(page.locator('.caption')).toHaveText(caption, late)
  await expect(play(page)).toBeFocused(late)
  await expect(page.locator('.surface canvas')).toHaveAttribute('data-original', 'yes')
  await page.getByRole('button', { name: 'Back to Earth' }).click()
  await expect(page.locator('.satellite')).toHaveClass(/visible/)
  await expect(page.locator('.station-overlay')).toBeHidden()
})

for (const [shot, caption] of Object.entries(captions))
  test(`returns control when interrupted in the ${shot} shot`, async ({ page, isMobile }) => {
    test.setTimeout(90_000)
    await arrive(page)
    await play(page).click()
    await expect(page.locator('.caption')).toHaveText(caption, { timeout: 45_000 })
    if (shot === 'dusk') await page.keyboard.press('Escape')
    else if (shot === 'satellite' && !isMobile) {
      await page.mouse.move(600, 300)
      await page.mouse.wheel(0, 100)
    } else if (shot === 'approach') await stop(page).click()
    else await dragGlobe(page, 60, 30)
    await expect(stop(page)).toHaveCount(0, { timeout: 2000 })
    await expect(play(page)).toBeFocused()
    // No camera lock survives, and neither does the rest of the sequence.
    await page.getByRole('link', { name: 'Modules' }).click()
    await page.getByRole('link', { name: 'Earth', exact: true }).click()
    const origin = page.getByText('27.00° N / 28.00° E')
    await expect(origin).toBeVisible()
    await dragGlobe(page, 70, 40)
    await expect(origin).toBeHidden()
  })

test('skips the station when its position is unknown', async ({ page }) => {
  await arrive(page, Date.parse('2027-02-01T18:00:00Z'))
  await play(page).click()
  await expect(page.locator('.caption')).toHaveText(captions.dusk, late)
  await expect(page.getByText(/The ISS was left out/)).toBeVisible(late)
  await expect(play(page)).toBeEnabled()
})

test('ends early when the model is missing', async ({ page }) => {
  test.setTimeout(90_000)
  await page.route('**/models/iss*.glb', (route) => route.fulfill({ status: 404 }))
  await arrive(page)
  await play(page).click()
  await expect(page.getByText(/The ISS was left out/)).toBeVisible({ timeout: 60_000 })
  await expect(play(page)).toBeEnabled()
  // The camera is above Earth again instead of next to a model that is not there.
  await expect(page.locator('.satellite')).toHaveClass(/visible/)
  await expect(page.getByRole('button', { name: 'Back to Earth' })).toHaveCount(0)
})

test('cuts between shots under reduced motion', async ({ page }) => {
  test.setTimeout(90_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await arrive(page)
  await play(page).click()
  await expect(page.locator('.caption')).toHaveText(captions.satellite, late)
  const { width, height } = page.viewportSize()!
  // Already above the station, long before a flight there could end.
  await expect
    .poll(
      async () => {
        const box = await page.locator('.satellite').boundingBox()
        return box ? Math.hypot(box.x - width / 2, box.y - height / 2) : Infinity
      },
      { timeout: 2500 },
    )
    .toBeLessThan(5)
  await expect(page.locator('.caption')).toHaveText(captions.station, late)
})

test('keeps the text below the title on a phone on its side', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 300 })
  await arrive(page)
  await page.route('**/stations.json', (route) => route.abort())
  await page.reload()
  await expect(page.getByText(/shows only Earth/)).toBeVisible(late)
  const title = (await page.getByRole('heading', { name: 'Director' }).boundingBox())!
  const notes = (await page.locator('.director-notes').boundingBox())!
  expect(notes.y).toBeGreaterThanOrEqual(title.y + title.height)
  expect(notes.y + notes.height).toBeLessThanOrEqual(300)
})
