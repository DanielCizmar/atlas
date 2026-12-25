import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { parseElements } from '../src/domain/orbit/elements'
import { fullMoons } from '../src/domain/moments/calendar'
import { findPasses, rankByMoon } from '../src/domain/moments/passes'

const { elements } = JSON.parse(readFileSync('src/domain/orbit/iss.fixture.json', 'utf8')) as {
  elements: Record<string, unknown>
}
const snapshot = (record: unknown) => ({
  data: [record],
  meta: { source: 'CelesTrak', fetchedAt: '2026-12-22T12:00:00Z' },
})
const now = Date.parse('2026-12-22T18:00:00Z')
const day = 86_400_000
const observer = { latitude: 51.4779, longitude: 0, height: 50 }
const passes = findPasses(parseElements(elements), observer, now, now + 7 * day)
const time = (utc: number) => new Date(utc).toISOString().slice(11, 19)

test.beforeEach(async ({ page }, { title }) => {
  if (title.includes('new orbital data')) await page.clock.install({ time: now })
  else await page.clock.setFixedTime(now)
  await page.addInitScript(() => {
    if (!localStorage.getItem('atlas.timeZone')) localStorage.setItem('atlas.timeZone', 'UTC')
  })
})

async function arrive(page: Page, place: object | null = observer) {
  await page.route('**/data/orbits/stations.json', (route) =>
    route.fulfill({ json: snapshot(elements) }),
  )
  if (place)
    await page.addInitScript(
      (saved) => localStorage.setItem('atlas.observer', saved),
      JSON.stringify(place),
    )
  await page.goto('/moments')
}
const rows = (page: Page) => page.locator('.pass-list button')
const clockText = (page: Page) =>
  page.getByRole('group', { name: 'Simulation time' }).locator('.clock-face')

test('asks for a place, then adds passes over it on the same canvas', async ({ page }) => {
  await page.route('**/data/orbits/stations.json', (route) =>
    route.fulfill({ json: snapshot(elements) }),
  )
  await page.goto('/')
  await expect(page.locator('.surface.rendered canvas')).toBeVisible()
  await page.locator('.surface canvas').evaluate((el) => el.setAttribute('data-original', 'yes'))
  await page.getByRole('link', { name: 'Moments' }).click()
  await expect(page).toHaveTitle('Moments · ATLAS')
  // Full Moons need neither a place nor orbital data.
  await expect(rows(page)).toHaveText(['01:28Full Moon'])
  const form = page.getByRole('form', { name: 'Observer' })
  await form.getByLabel('Latitude').fill('51.4779')
  await form.getByLabel('Longitude').fill('0')
  await form.getByLabel('Height').fill('50')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(rows(page).first()).toContainText(time(passes[0]!.rise.utc).slice(0, 5))
  await expect(page.locator('.observer-mark')).toHaveClass(/visible/)
  await expect(page.locator('.surface canvas')).toHaveAttribute('data-original', 'yes')
  await page.getByRole('link', { name: 'Modules' }).click()
  await expect(page.locator('.observer-overlay')).toBeHidden()
})

test('opens a pass in the scene, replays it and returns to now', async ({ page }) => {
  await arrive(page)
  const { rise, culmination, set } = passes[0]!
  await rows(page).first().click()
  await expect(page.getByRole('heading', { name: 'ISS pass' })).toBeFocused()
  await expect(clockText(page)).toContainText(time(culmination.utc))
  await expect(page.locator('.pass-points time')).toHaveText(
    [rise, culmination, set].map(({ utc }) => time(utc)),
  )
  await expect(page.getByText('Simulation from CelesTrak orbital data')).toBeVisible()
  await expect(page.getByRole('img', { name: /Sky chart/ })).toBeVisible()
  await expect(page.locator('.sky-chart .iss')).toBeVisible()
  await expect(page.locator('.satellite')).toHaveClass(/visible/)
  await expect(page.locator('.observer-mark')).toHaveClass(/visible/)

  await page.keyboard.press('Escape')
  await expect(rows(page).first()).toBeVisible()
  await expect(clockText(page)).toContainText('18:00:00')
  await expect(page.getByText('Live', { exact: true })).toHaveCount(1)
})

test('shows the list only once the passes are in it', async ({ page }) => {
  let answer = () => {}
  const held = new Promise<void>((resolve) => (answer = resolve))
  await arrive(page)
  await page.route('**/data/orbits/stations.json', async (route) => {
    await held
    await route.fulfill({ json: snapshot(elements) })
  })
  await page.reload()
  await expect(page.getByText('Loading orbital data…')).toBeVisible()
  await expect(rows(page)).toHaveCount(0)
  answer()
  await expect(rows(page).first()).toContainText('ISS')
})

test('orders passes by distance from the Moon', async ({ page }) => {
  await arrive(page)
  await page.getByRole('button', { name: 'Passes nearest the Moon' }).click()
  const ranked = rankByMoon(passes)
  await expect(rows(page)).toHaveCount(ranked.length)
  await expect(rows(page).first()).toContainText(time(ranked[0]!.rise.utc).slice(0, 5))
  await expect(rows(page).first()).toContainText('from the Moon')
})

test('recalculates an open pass from new orbital data and stops a replay', async ({ page }) => {
  await arrive(page)
  await rows(page).first().click()
  await page.getByRole('button', { name: 'Replay the pass' }).click()
  await page.clock.runFor(15_000)
  await expect(clockText(page)).toContainText(time(passes[0]!.set.utc))
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible()

  const notice = page.getByText('Recalculated from new orbital data.')
  await expect(notice).toHaveCount(0)
  const later = Date.parse(elements.EPOCH + 'Z') + 3_600_000
  const turned = Number(elements.MEAN_ANOMALY) + (Number(elements.MEAN_MOTION) * 360) / 24
  await page.route('**/data/orbits/stations.json', (route) =>
    route.fulfill({
      json: snapshot({
        ...elements,
        EPOCH: new Date(later).toISOString().slice(0, -1),
        MEAN_ANOMALY: turned % 360,
      }),
    }),
  )
  await page.clock.fastForward('01:01:00')
  await expect(notice).toBeVisible()
})

test('explains a place without passes and missing data', async ({ page }) => {
  await arrive(page, { latitude: 88, longitude: 0, height: 0 })
  await expect(page.getByText(/No ISS passes found/)).toBeVisible()
  await expect(rows(page)).toHaveText(['01:28Full Moon'])
  await page.route('**/data/orbits/stations.json', (route) => route.fulfill({ status: 404 }))
  await page.reload()
  await expect(page.getByText(/The orbital data could not load/)).toBeVisible()
  await expect(rows(page)).toHaveText(['01:28Full Moon'])
  await expect(page.getByRole('button', { name: 'Observer', exact: true })).toBeEnabled()
})

test('groups events by day in the chosen time zone', async ({ page }) => {
  await arrive(page)
  const moon = fullMoons(now, now + 31 * day)[0]!
  expect(new Date(moon).toISOString()).toContain('2026-12-24T01:28')
  const full = (date: string) =>
    page.getByRole('region', { name: date }).getByRole('button', { name: /Full Moon/ })
  await expect(full('Thu, 24 Dec 2026')).toHaveText('01:28Full Moon')
  // The same instant is still the evening before in New York.
  const zone = page.getByRole('combobox', { name: 'Time zone' })
  await zone.selectOption('America/New_York')
  await expect(full('Wed, 23 Dec 2026')).toHaveText('20:28Full Moon')
  await page.reload()
  await expect(zone).toHaveValue('America/New_York')

  await full('Wed, 23 Dec 2026').click()
  await expect(page.getByRole('heading', { name: 'Full Moon' })).toBeFocused()
  await expect(clockText(page)).toContainText(time(moon))
  await expect(page.locator('.pass-detail')).toContainText('Wed, 23 Dec 2026, 20:28 GMT-5')
  await expect(page.getByRole('img', { name: /Sky chart. The Moon is/ })).toBeVisible()
  await expect(page.locator('.observer-mark')).toHaveClass(/visible/)
  await page.getByRole('button', { name: 'Calendar' }).click()
  await expect(clockText(page)).toContainText('18:00:00')
})

test('covers the chosen range and restores a simulated time', async ({ page }) => {
  await arrive(page, null)
  const range = page.getByRole('combobox', { name: 'Show' })
  await range.selectOption('Next year')
  await expect(rows(page)).toHaveCount(fullMoons(now, Date.UTC(2026, 11, 22) + 366 * day).length)
  await page.locator('input[type="datetime-local"]').fill('2026-12-26T06:00')
  await range.selectOption('Next week')
  await expect(page.getByText('Nothing in this time.')).toBeVisible()
  await range.selectOption('Next month')
  await rows(page).first().click()
  await expect(clockText(page)).not.toContainText('06:00:00')
  await page.keyboard.press('Escape')
  await expect(clockText(page)).toContainText('06:00:00')
})

test('keeps the text clear of the controls and the clock', async ({ page, isMobile }) => {
  await arrive(page)
  const sizes = isMobile
    ? [[390, 844], [390, 664], [360, 560], [740, 300], [844, 390]] // prettier-ignore
    : [[1366, 768], [1920, 1080], [1280, 640], [1190, 800], [1024, 600]] // prettier-ignore
  for (const opened of [false, true]) {
    if (opened) await rows(page).first().click()
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width: width!, height: height! })
      await expect
        .poll(() =>
          page.evaluate(() => {
            const names = ['.back', '.readout h1', '.moments', '.controls', '.timebar']
            const boxes = names.map((n) => document.querySelector(n)!.getBoundingClientRect())
            const clashes = boxes.flatMap((p, i) =>
              boxes.flatMap((q, j) =>
                j > i &&
                p.left < q.right &&
                q.left < p.right &&
                p.top < q.bottom &&
                q.top < p.bottom
                  ? [`${names[i]} ${names[j]}`]
                  : [],
              ),
            )
            return boxes[2]!.height < 90 ? [...clashes, 'too low'] : clashes
          }),
        )
        .toEqual([])
    }
  }
})
