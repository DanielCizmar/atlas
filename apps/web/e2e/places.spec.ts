import { expect, test, type Page } from '@playwright/test'
import { places, type Place } from '../src/features/earth/places'
import { desktops, drawLess, overlaps, phones } from './overlaps'

test.beforeEach(async ({ page }) => {
  // Tests must not depend on NASA's server. Without tiles the local map stays in place.
  await page.route('https://gibs.earthdata.nasa.gov/**', (route) => route.abort())
})

const title = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 })

test('flies to a place from its icon and back above it', async ({ page, isMobile }) => {
  await page.goto('/earth?v=1&at=29.98,31.13,9000')
  await expect(page.locator('[data-place="pyramids-of-giza"]')).toHaveClass(/visible/)
  const { width, height } = page.viewportSize()!
  if (isMobile) await page.touchscreen.tap(width / 2, height / 2)
  else {
    await page.mouse.move(width / 2, height / 2)
    await expect(page.locator('.place.hinted')).toHaveText('Pyramids of Giza')
    // The icon answers instead of the country below it.
    await expect(page.locator('.country-name')).toHaveCSS('opacity', '0')
    await page.mouse.click(width / 2, height / 2)
  }
  await expect(page).toHaveURL(/\/earth\/pyramids-of-giza$/)
  await expect(title(page, 'Pyramids of Giza')).toBeFocused()
  await expect(page.getByText('King Khufu')).toBeVisible()
  await expect(page.getByRole('link', { name: /^Source:/ })).toHaveAttribute('href', /^https:/)
  // The 3D model takes the place of the icon.
  await expect(page.locator('.place.visible')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/earth$/)
  await expect(title(page, 'Earth')).toBeVisible()
  await expect(page.locator('.readout .micro')).toHaveText(/29\.98° N\s+\/\s+31\.13° E/)
  await expect.poll(() => page.locator('.place.visible').count()).toBeGreaterThan(1)
})

test('opens a place by name and shows it by day', async ({ page }) => {
  await page.goto('/earth/taj-mahal?v=1&t=2026-12-21T20:00:00Z')
  await expect(page).toHaveURL(/\/earth\/taj-mahal$/)
  await expect(page).toHaveTitle('Taj Mahal · ATLAS')
  await page.getByRole('button', { name: 'See it by day' }).click()
  await expect(page.getByText('It is night there')).toHaveCount(0)
  await page.getByRole('button', { name: 'Share this view' }).click()
  await expect(page.getByRole('textbox', { name: 'Link to this view' })).toHaveValue(
    /\/earth\/taj-mahal\?v=1&t=2026-12-22T0\d:\d\d:\d\dZ$/,
  )
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Places' }).click()
  const list = page.getByRole('list', { name: 'Places' })
  await expect(list.getByRole('link')).toHaveCount(places.length)
  await list.getByRole('link', { name: 'Uluru' }).click()
  await expect(title(page, 'Uluru')).toBeVisible()
  await expect(list).toHaveCount(0)
})

test('hides the icons and ignores unknown places', async ({ page }) => {
  await page.goto('/earth/atlantis')
  await expect(page).toHaveURL(/\/earth$/)
  await expect(page.locator('.place.visible').first()).toBeAttached()
  await page.getByRole('button', { name: 'Display' }).click()
  await page.getByRole('checkbox', { name: 'Famous places' }).uncheck()
  await expect(page.locator('.place')).toHaveCount(0)
})

test('keeps the text about a place clear of the controls', async ({ page, isMobile }) => {
  await drawLess(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // The longest texts, at night, when there is one more line.
  const size = ({ text, source }: Place) => text.length + source.name.length
  const longest = [...places].sort((a, b) => size(b) - size(a)).slice(0, 3)
  for (const { id, longitude } of longest) {
    const midnight = new Date(Date.UTC(2026, 11, 21, 24) - (longitude / 15) * 3_600_000)
    await page.goto(`/earth/${id}?v=1&t=${midnight.toISOString()}`)
    await expect(page.getByText('It is night there')).toBeVisible()
    for (const [width, height] of isMobile ? phones : desktops) {
      await page.setViewportSize({ width, height })
      await expect(page.locator('.photo .ready')).toBeVisible()
      await expect.poll(() => overlaps(page), `${id} at ${width} × ${height}`).toEqual([])
      expect(
        await page.locator('.close-up').evaluate((el) => el.scrollWidth <= el.clientWidth),
        `${id} fits the width of ${width}`,
      ).toBe(true)
      const [tools, controls] = await Promise.all(
        ['.tools', '.controls'].map((panel) => page.locator(panel).boundingBox()),
      )
      expect(controls!.y).toBeGreaterThan(tools!.y + tools!.height)
    }
  }
})

test('enlarges the photo with its credit', async ({ page, isMobile }) => {
  const large: string[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/photos/taj-mahal.webp')) large.push(request.url())
  })
  await page.goto('/earth/taj-mahal')
  await page.getByRole('button', { name: 'Enlarge the photo of Taj Mahal' }).click()
  const dialog = page.getByRole('dialog', { name: 'Photo of Taj Mahal' })
  await expect(dialog.getByRole('img')).toBeVisible()
  await expect(dialog.getByRole('link', { name: 'CC BY-SA 4.0' })).toBeVisible()
  await expect.poll(() => large.length).toBe(1)
  // Escape closes the photo first and keeps the place.
  if (isMobile) await dialog.getByRole('button', { name: 'Close' }).click()
  else await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/\/earth\/taj-mahal$/)
})

test('keeps the icon and text when the model and photo are missing', async ({ page }) => {
  await page.route(/\/photos\/|\/models\//, (route) => route.abort())
  const failed = page.waitForEvent('requestfailed', (request) => request.url().endsWith('.glb'))
  await page.goto('/earth/stonehenge')
  await failed
  await expect(page.getByText('The central stones')).toBeVisible()
  await expect(page.locator('.place.visible')).toHaveCount(1)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.photo')).toHaveCount(0)
})
