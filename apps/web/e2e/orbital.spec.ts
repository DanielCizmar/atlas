import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { dragGlobe } from './drag'
import { parseElements } from '../src/domain/orbit/elements'
import { formatAzimuth, formatCoordinates, formatElevation } from '../src/domain/coordinates/format'
import { sightingOf } from '../src/domain/coordinates/observer'
import { stateAt } from '../src/domain/orbit/orbit'

const { elements } = JSON.parse(readFileSync('src/domain/orbit/iss.fixture.json', 'utf8')) as {
  elements: unknown
}
const snapshot = {
  data: [elements],
  meta: { source: 'CelesTrak', fetchedAt: '2026-12-22T12:00:00Z' },
}
const now = Date.parse('2026-12-22T18:00:00Z')
const coordinates = (utc: number) => {
  const { latitude, longitude } = stateAt(parseElements(elements), utc)!
  return formatCoordinates(latitude, longitude).replace(/\s+/g, ' ')
}

async function serveSnapshot(page: Page) {
  await page.route('**/data/orbits/stations.json', (route) => route.fulfill({ json: snapshot }))
}
const seek = async (page: Page, utc: string) => {
  const bar = page.getByRole('group', { name: 'Simulation time' })
  await bar.locator('input[type="datetime-local"]').fill(utc)
}

// Cesium times drags with the browser's clock, so a frozen one keeps the globe turning forever.
const runningClock = { tag: '@running-clock' }
test.beforeEach(({ page }, { tags }) =>
  tags.includes(runningClock.tag)
    ? page.clock.install({ time: now })
    : page.clock.setFixedTime(now),
)

test('follows the ISS from the menu on the same canvas', async ({ page }) => {
  await serveSnapshot(page)
  const requests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/data/orbits/')) requests.push(request.url())
  })
  await page.goto('/')
  await expect(page.locator('.surface.rendered canvas')).toBeVisible()
  expect(requests).toEqual([])
  await page.locator('.surface canvas').evaluate((el) => el.setAttribute('data-original', 'yes'))
  await page.getByRole('link', { name: 'Orbital' }).click()
  await expect(page).toHaveTitle('Orbital · ATLAS')
  const viewer = page.getByRole('region', { name: 'Orbital viewer' })
  await expect(viewer.locator('.micro')).toHaveText(coordinates(now))
  await expect(viewer.getByText(/Altitude\s*4[12]\d km/)).toBeVisible()
  await expect(
    viewer.getByText(/Simulation from CelesTrak.*22 Dec, 09:56 UTC, 8 hours earlier/),
  ).toBeVisible()

  // The camera arrives above the station. It aims at the centre of a slightly flattened Earth,
  // which moves the station up to 3 px from the middle.
  const { width, height } = page.viewportSize()!
  const marker = page.locator('.satellite')
  await expect(marker).toHaveClass(/visible/)
  await expect
    .poll(async () => {
      const box = (await marker.boundingBox())!
      return Math.hypot(box.x - width / 2, box.y - height / 2)
    })
    .toBeLessThan(5)
  await expect(page.locator('.track-time.visible').first()).toHaveText(/^\d\d:(00|15|30|45)$/)

  await page.getByRole('link', { name: 'Modules' }).click()
  await expect(page.locator('.surface')).toHaveCSS('--cover', '1')
  await expect(page.locator('.orbit-overlay')).toBeHidden()
  await page.getByRole('link', { name: 'Orbital' }).click()
  await expect(marker).toHaveClass(/visible/)
  await expect(page.locator('.surface canvas')).toHaveAttribute('data-original', 'yes')
  expect(requests).toHaveLength(1)
})

const follow = (page: Page) => page.getByRole('button', { name: 'Follow the ISS' })
const fromCentre = async (page: Page) => {
  const { width, height } = page.viewportSize()!
  // Nothing to measure while Earth hides the marker.
  const box = await page.locator('.satellite').boundingBox()
  return box ? Math.hypot(box.x - width / 2, box.y - height / 2) : Infinity
}

test('follows the ISS through time until the globe is dragged', async ({ page }) => {
  await serveSnapshot(page)
  await page.goto('/orbital')
  const position = page.locator('.readout .micro')
  const marker = page.locator('.satellite')
  await expect(position).toHaveText(coordinates(now))
  await expect(follow(page)).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => fromCentre(page)).toBeLessThan(5)
  // Half a revolution later the station is on the other side of Earth.
  await seek(page, '2026-12-22T18:46')
  await expect(position).toHaveText(coordinates(Date.parse('2026-12-22T18:46:00Z')))
  await expect(marker).toHaveClass(/visible/)
  await expect.poll(() => fromCentre(page)).toBeLessThan(5)
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(follow(page)).toHaveAttribute('aria-pressed', 'true')

  await dragGlobe(page, 70, 40)
  await expect(follow(page)).toHaveAttribute('aria-pressed', 'false')
  await seek(page, '2026-12-22T19:32')
  await expect(marker).not.toHaveClass(/visible/)
  await follow(page).click()
  await expect(marker).toHaveClass(/visible/)
  await expect.poll(() => fromCentre(page)).toBeLessThan(5)
})

test('leaves no camera lock behind and respects reduced motion', runningClock, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await serveSnapshot(page)
  await page.goto('/orbital')
  await expect(page.locator('.satellite')).toHaveClass(/visible/)
  await seek(page, '2026-12-22T18:46')
  await expect.poll(() => fromCentre(page), { timeout: 1000 }).toBeLessThan(5)
  await page.getByRole('link', { name: 'Modules' }).click()
  await page.getByRole('link', { name: 'Earth' }).click()
  const origin = page.getByText('27.00° N / 28.00° E')
  await expect(origin).toBeVisible()
  await dragGlobe(page, 70, 40)
  await expect(origin).toBeHidden()
  // Following starts again on the next visit.
  await page.goBack()
  await page.goBack()
  await expect(page).toHaveURL(/\/orbital$/)
  await expect(follow(page)).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => fromCentre(page)).toBeLessThan(5)
})

test('pauses following at high clock speeds', async ({ page, isMobile }) => {
  await serveSnapshot(page)
  await page.goto('/orbital')
  await expect(page.locator('.satellite')).toHaveClass(/visible/)
  if (isMobile) await page.getByRole('button', { name: 'Time controls' }).click()
  await page.getByRole('radio', { name: '1 h', exact: true }).check()
  const note = page.getByText('The camera follows the ISS at up to 1 min per second.')
  await expect(note).toBeVisible()
  await page.getByRole('radio', { name: '1 min', exact: true }).check()
  await expect(note).toBeHidden()
  await expect.poll(() => fromCentre(page)).toBeLessThan(5)
})

test('explains times without a reliable position', async ({ page, isMobile }) => {
  await serveSnapshot(page)
  await page.goto('/orbital')
  const status = page.locator('.orbit-notes [role="status"]')
  await expect(page.locator('.satellite')).toHaveClass(/visible/)
  await expect(status).toBeEmpty()
  await seek(page, '2026-12-27T18:00')
  await expect(status).toHaveText(/less accurate/)
  await seek(page, '2027-02-01T18:00')
  await expect(status).toHaveText(
    'The ISS position is known only from 15 Dec, 09:56 UTC to 29 Dec, 09:56 UTC.',
  )
  await expect(page.locator('.satellite')).not.toHaveClass(/visible/)
  await expect(follow(page)).toBeDisabled()
  if (isMobile) await page.getByRole('button', { name: 'Time controls' }).click()
  await page.getByRole('button', { name: 'Return to now' }).click()
  await expect(page.locator('.satellite')).toHaveClass(/visible/)
})

test('turns lines off with their legend and starts without countries', async ({ page }) => {
  await serveSnapshot(page)
  const countries: string[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/countries.json')) countries.push(request.url())
  })
  await page.goto('/orbital')
  const times = page.locator('.track-time.visible')
  const legend = page.getByRole('list', { name: 'Lines on the globe' })
  await expect(times.first()).toBeAttached()
  await expect(legend.getByRole('listitem')).toHaveText(['Orbit', 'Ground track, times in UTC'])
  await page.getByRole('button', { name: 'Display' }).click()
  await expect(page.getByRole('checkbox', { name: 'Country names' })).not.toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Country borders' })).not.toBeChecked()
  expect(countries).toEqual([])
  await page.getByRole('checkbox', { name: 'Ground track' }).uncheck()
  await expect(times).toHaveCount(0)
  await expect(legend.getByRole('listitem')).toHaveText(['Orbit'])
  await page.getByRole('checkbox', { name: 'Orbit' }).uncheck()
  await expect(legend).toHaveCount(0)
  await expect(page.locator('.satellite')).toHaveClass(/visible/)
  // Earth keeps its own choice.
  await page.goto('/earth')
  await page.getByRole('button', { name: 'Display' }).click()
  await expect(page.getByRole('checkbox', { name: 'Country names' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Ground track' })).toHaveCount(0)
})

test('says so when the snapshot itself is out of date', async ({ page }) => {
  await serveSnapshot(page)
  await page.clock.setFixedTime('2027-02-01T18:00:00Z')
  await page.goto('/orbital')
  await expect(page.locator('.orbit-notes [role="status"]')).toHaveText(
    'The orbital data is out of date. It was last valid on 29 Dec, 09:56 UTC.',
  )
})

test('recovers from a missing snapshot and leaves Earth usable', async ({ page }) => {
  let broken = true
  await page.route('**/data/orbits/stations.json', (route) =>
    // A static host can answer a missing file with the app's own page.
    broken
      ? route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
      : route.fulfill({ json: snapshot }),
  )
  await page.goto('/orbital')
  await expect(page.getByText('The orbital data could not load.')).toBeVisible()
  await expect(page.locator('.surface.rendered canvas')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeEnabled()
  await expect(page.getByRole('alert')).toHaveCount(0)
  broken = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('.satellite')).toHaveClass(/visible/)
  await expect(page.getByText('The orbital data could not load.')).toBeHidden()
})

test('keeps the notes between the globe and the time panel on phones', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Larger screens show the notes beside the globe.')
  await serveSnapshot(page)
  await page.goto('/orbital')
  for (const [width, height] of [
    [390, 844],
    [360, 660],
  ] as const) {
    await page.setViewportSize({ width, height })
    const notes = (await page.locator('.orbit-notes').boundingBox())!
    const bar = (await page.getByRole('group', { name: 'Simulation time' }).boundingBox())!
    expect(notes.y).toBeGreaterThan(height / 2 + width * 0.37)
    expect(notes.y + notes.height).toBeLessThanOrEqual(bar.y)
  }
  // On its side nothing covers anything else and the clock leaves the height to the globe.
  await page.setViewportSize({ width: 740, height: 300 })
  const boxes = await page
    .locator('.back, .readout h1, .orbit-legend, .orbit-facts, .visit, .orbit-notes .provenance')
    .evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON() as DOMRect))
  boxes.sort((a, b) => a.top - b.top)
  expect(boxes).toHaveLength(6)
  for (const [i, box] of boxes.entries())
    expect(box.bottom).toBeLessThanOrEqual(boxes[i + 1]?.top ?? 276)
  const clock = (await page.getByRole('group', { name: 'Simulation time' }).boundingBox())!
  expect(clock.y + clock.height).toBeLessThan(52)
})

test('says where to look for the ISS from a chosen place', async ({ page, isMobile }) => {
  await serveSnapshot(page)
  await page.goto('/orbital')
  const button = page.getByRole('button', { name: 'Observer', exact: true })
  await button.click()
  const panel = page.getByRole('form', { name: 'Observer' })
  const latitude = panel.getByLabel('Latitude')
  const longitude = panel.getByLabel('Longitude')
  const result = panel.getByRole('region', { name: 'ISS from the observer' })
  await expect(result).toHaveCount(0)
  await latitude.fill('95')
  await longitude.fill('17,1077')
  await longitude.press('Enter')
  await expect(latitude).toBeFocused()
  await expect(latitude).toHaveAccessibleDescription('Enter −90 to 90')
  await latitude.fill('48.1486')
  await panel.getByLabel('Height').fill('180')
  await panel.getByRole('button', { name: 'Save' }).click()

  const observer = { latitude: 48.1486, longitude: 17.1077, height: 180 }
  const expected = (utc: number) => {
    const { azimuth, elevation } = sightingOf(
      observer,
      stateAt(parseElements(elements), utc)!.position,
    )
    return [formatAzimuth(azimuth), formatElevation(elevation)]
  }
  const shown = result.locator('dd')
  await expect(shown.nth(0)).toHaveText(expected(now)[0]!)
  await expect(shown.nth(1)).toHaveText(expected(now)[1]!)

  // It stays inside the screen, also on a phone on its side, and scrolls where it must.
  const sizes = isMobile
    ? [
        [390, 664],
        [320, 560],
        [740, 300],
      ]
    : [
        [1366, 768],
        [1024, 600],
      ]
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width: width!, height: height! })
    // The buttons glide to their new place.
    await expect
      .poll(async () => {
        const box = (await page.locator('.popover-panel').boundingBox())!
        return Math.min(box.x, box.y, height! - box.y - box.height)
      })
      .toBeGreaterThanOrEqual(0)
    await expect(shown.nth(0)).toBeInViewport({ ratio: 1 })
  }

  // The place survives a reload and never enters the address.
  await page.reload()
  await seek(page, '2026-12-22T18:46')
  await button.click()
  await expect(latitude).toHaveValue('48.1486')
  const later = expected(Date.parse('2026-12-22T18:46:00Z'))
  await expect(shown.nth(0)).toHaveText(later[0]!)
  await expect(shown.nth(1)).toHaveText(later[1]!)
  expect(page.url()).not.toContain('48.1')
  await seek(page, '2027-02-01T18:00')
  await expect(result).toHaveText('The ISS position is not available for this time.')
  await panel.getByRole('button', { name: 'Clear' }).click()
  await expect(result).toHaveCount(0)
  await expect(latitude).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
})
