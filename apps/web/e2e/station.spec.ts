import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { dragGlobe } from './drag'

const { elements } = JSON.parse(readFileSync('src/domain/orbit/iss.fixture.json', 'utf8')) as {
  elements: unknown
}
const snapshot = {
  data: [elements],
  meta: { source: 'CelesTrak', fetchedAt: '2026-12-22T12:00:00Z' },
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: Date.parse('2026-12-22T18:00:00Z') })
  await page.route('**/data/orbits/stations.json', (route) => route.fulfill({ json: snapshot }))
  // Tests must not depend on NASA's server. Without tiles the local map stays in place.
  await page.route('https://gibs.earthdata.nasa.gov/**', (route) => route.abort())
})

const title = (page: Page) => page.getByRole('heading', { name: 'International Space Station' })
/** Shown once the model is ready and the camera has arrived. */
const dots = (page: Page) => page.locator('.part.visible')
const fromCentre = async (page: Page) => {
  const { width, height } = page.viewportSize()!
  const box = await page.locator('.satellite.visible').boundingBox()
  return box ? Math.hypot(box.x - width / 2, box.y - height / 2) : Infinity
}

test('opens the station from its marker and flies back', async ({ page }) => {
  await page.goto('/orbital')
  await page.locator('.surface canvas').evaluate((el) => el.setAttribute('data-original', 'yes'))
  await expect.poll(() => fromCentre(page)).toBeLessThan(5)
  const { width, height } = page.viewportSize()!
  await page.mouse.click(width / 2, height / 2)
  await expect(page).toHaveURL(/\/orbital\/iss$/)
  await expect(title(page)).toBeVisible()
  await expect(dots(page).first()).toBeAttached()
  await expect(page.locator('.satellite')).not.toBeVisible()

  // Turning the station keeps it in view.
  await dragGlobe(page, 60, 20)
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(page).toHaveURL(/\/orbital\/iss$/)
  await expect(dots(page).first()).toBeAttached()

  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/orbital$/)
  await expect.poll(() => fromCentre(page)).toBeLessThan(5)
  await expect(page.locator('.surface canvas')).toHaveAttribute('data-original', 'yes')
  await expect(page.getByRole('button', { name: 'Follow the ISS' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('streams a sharper Earth only while the station is in view', async ({ page }) => {
  let tiles = 0
  const layers = new Set<string>()
  await page.route('https://gibs.earthdata.nasa.gov/**', (route) => {
    tiles++
    layers.add(route.request().url().split('/best/')[1]!.split('/')[0]!)
    return route.fulfill({ path: 'public/textures/earth-water.webp', contentType: 'image/webp' })
  })
  await page.goto('/orbital')
  await expect.poll(() => fromCentre(page)).toBeLessThan(5)
  expect(tiles).toBe(0)
  const { width, height } = page.viewportSize()!
  await page.mouse.click(width / 2, height / 2)
  await expect(dots(page).first()).toBeAttached()
  await expect.poll(() => tiles).toBeGreaterThan(0)
  expect(layers).toContain('BlueMarble_ShadedRelief_Bathymetry')
  expect(layers).toContain('VIIRS_NOAA20_CorrectedReflectance_TrueColor')
  await expect(page.getByRole('link', { name: 'NASA GIBS' })).toBeVisible()

  await page.keyboard.press('Escape')
  await expect.poll(() => fromCentre(page)).toBeLessThan(5)
  await expect(page.getByRole('link', { name: 'NASA GIBS' })).not.toBeVisible()
})

test('waits for the view to load, but not for a server that never answers', async ({ page }) => {
  await page.route('https://gibs.earthdata.nasa.gov/**', () => {})
  await page.goto('/orbital')
  await expect.poll(() => fromCentre(page)).toBeLessThan(5)
  await page.getByRole('link', { name: 'See it up close' }).click()
  const progress = page.getByRole('progressbar', { name: 'Loading the view' })
  await expect(progress).toBeVisible()
  await expect(dots(page).first()).toBeAttached()
  await expect(progress).not.toBeVisible()
})

test('shows facts and turns to a part of the station', async ({ page, isMobile }) => {
  await page.goto('/orbital/iss')
  await expect(dots(page).first()).toBeAttached()
  await expect(page.getByText('about 90% as strong')).toBeVisible()
  const whole = page.getByRole('button', { name: 'Whole station' })
  await expect(whole).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Cupola' }).click()
  await expect(page.getByText('16 sunrises')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Cupola' })).toBeVisible()
  await expect(page.locator('[data-part="cupola"]')).toHaveClass(/visible/)
  await expect(page.locator('[data-part="cupola"]')).toHaveClass(/selected/)
  await whole.click()
  await expect(page.getByText('about 90% as strong')).toBeVisible()
  await expect(page.locator('.part.selected')).toHaveCount(0)

  // A dot on the model picks a part too. Which dots fit depends on the screen.
  await dots(page).first().dispatchEvent('click')
  await expect(whole).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.part.selected')).toHaveCount(1)

  if (isMobile) await page.getByRole('button', { name: 'Time controls' }).click()
  await expect(page.getByRole('radio', { name: '1 h', exact: true })).toBeDisabled()
})

test('keeps the facts clear of the controls', async ({ page, isMobile }) => {
  test.slow()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/orbital/iss')
  await expect(dots(page).first()).toBeAttached()
  const list = page.getByRole('list', { name: 'Parts of the station' })
  const parts = await list.getByRole('button').allTextContents()
  const phones = [
    [390, 664],
    [360, 640],
    [320, 640],
    [740, 360],
    [844, 390],
  ]
  const desktops = [
    [1024, 600],
    [1024, 768],
    [1280, 640],
    [1366, 768],
  ]
  for (const [width, height] of (isMobile ? phones : desktops) as [number, number][]) {
    await page.setViewportSize({ width, height })
    // Pairs of panels that share any area.
    const overlaps = () =>
      page.evaluate(() => {
        const boxes = ['.back', '.readout h1', '.station-details', '.controls', '.timebar'].map(
          (selector) =>
            [selector, document.querySelector(selector)!.getBoundingClientRect()] as const,
        )
        return boxes.flatMap(([a, p], i) =>
          boxes
            .slice(i + 1)
            .filter(
              ([, q]) =>
                p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom,
            )
            .map(([b]) => `${a} ${b}`),
        )
      })
    for (const label of parts) {
      await list.getByRole('button', { name: label }).click()
      await expect.poll(overlaps, `${label} at ${width} × ${height}`).toEqual([])
    }
    expect(
      await page.locator('.station-details').evaluate((el) => {
        const { bottom, right } = el.getBoundingClientRect()
        return bottom <= innerHeight && right <= innerWidth
      }),
    ).toBe(true)
  }
})

test('leaves Earth usable after leaving from up close', async ({ page }) => {
  await page.goto('/earth')
  await page.getByRole('link', { name: 'Modules' }).click()
  await page.getByRole('link', { name: 'Orbital' }).click()
  await page.getByRole('link', { name: 'See it up close' }).click()
  await expect(dots(page).first()).toBeAttached()
  // Straight to the menu and to Earth, without the flight back.
  await page.evaluate(() => history.go(-2))
  await expect(page).toHaveURL(/\/$/)
  await page.getByRole('link', { name: 'Earth' }).click()
  const origin = page.getByText('27.00° N / 28.00° E')
  await expect(origin).toBeVisible()
  await dragGlobe(page, 70, 40)
  await expect(origin).toBeHidden()
})

test('explains a missing model and a time without a position', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/models/*.glb', (route) => route.fulfill({ status: 404 }))
  await page.goto('/orbital/iss')
  await expect(page.getByText('The 3D model could not load.')).toBeVisible()
  await expect(page.getByText('about 90% as strong')).toBeVisible()
  await page
    .getByRole('group', { name: 'Simulation time' })
    .locator('input[type="datetime-local"]')
    .fill('2027-03-01T12:00')
  await expect(page.getByText('The ISS position is known only from')).toBeVisible()
  await page.getByRole('link', { name: 'Orbital' }).click()
  await expect(page.getByRole('heading', { name: 'ISS', exact: true })).toBeVisible()
})
