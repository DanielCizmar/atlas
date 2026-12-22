import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { formatCoordinates } from '../src/domain/coordinates/format'
import { parseElements } from '../src/domain/orbit/elements'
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

test.beforeEach(({ page }) => page.clock.setFixedTime(now))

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

test('moves the ISS with the clock and finds it again', async ({ page }) => {
  await serveSnapshot(page)
  await page.goto('/orbital')
  const position = page.locator('.readout .micro')
  await expect(position).toHaveText(coordinates(now))
  // Half a revolution later the station is behind Earth.
  await seek(page, '2026-12-22T18:46')
  await expect(position).toHaveText(coordinates(Date.parse('2026-12-22T18:46:00Z')))
  const marker = page.locator('.satellite')
  await expect(marker).not.toHaveClass(/visible/)
  await page.getByRole('button', { name: 'Center on the ISS' }).click()
  await expect(marker).toHaveClass(/visible/)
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
  await expect(page.getByRole('button', { name: 'Center on the ISS' })).toBeDisabled()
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
})
