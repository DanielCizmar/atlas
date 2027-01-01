import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { parseElements } from '../src/domain/orbit/elements'
import { findPasses, rankByMoon } from '../src/domain/moments/passes'
import { skyEvents } from '../src/domain/moments/skyEvents'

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
const seen = passes.find(({ visible }) => visible)!
const title = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 })
const issOnly = (page: Page) => page.getByRole('button', { name: 'ISS passes' }).click()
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
  await page.goto('/orbital/moments')
}
const rows = (page: Page) => page.locator('.pass-list button')
const clockText = (page: Page) =>
  page.getByRole('group', { name: 'Simulation time' }).locator('.clock-face')

test('finds the place with one press and adds visible passes on the same canvas', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 51.47791, longitude: 0.0012 })
  await page.route('**/data/orbits/stations.json', (route) =>
    route.fulfill({ json: snapshot(elements) }),
  )
  await page.goto('/')
  await expect(page.locator('.surface.rendered canvas')).toBeVisible()
  await page.locator('.surface canvas').evaluate((el) => el.setAttribute('data-original', 'yes'))
  await page.getByRole('link', { name: 'Orbital' }).click()
  await page.getByRole('link', { name: 'Moments in the sky' }).click()
  await expect(page).toHaveTitle('Moments · ATLAS')
  // Events in the sky need neither a place nor orbital data.
  await expect(rows(page).first()).toBeVisible()
  await expect(rows(page).filter({ hasText: 'ISS' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Use my location' }).click()
  await expect(rows(page).filter({ hasText: 'ISS visible' }).first()).toContainText(
    time(seen.visible!.start).slice(0, 5),
  )
  // Rounded to about a kilometre and never in the address.
  await expect(page.getByText('51.48° N / 0.00°')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('atlas.observer'))).toBe(
    '{"latitude":51.48,"longitude":0,"height":0}',
  )
  expect(page.url()).not.toContain('51')
  await expect(page.locator('.observer-mark')).toHaveClass(/visible/)
  await expect(page.locator('.surface canvas')).toHaveAttribute('data-original', 'yes')
  await page.getByRole('link', { name: 'Orbital' }).click()
  await expect(page.locator('.observer-overlay')).toBeHidden()
})

test('takes a tap on the globe when the location is refused', async ({ page, isMobile }) => {
  await arrive(page, null)
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_, refuse) =>
      refuse?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError)
  })
  await page.reload()
  await expect(page.locator('.surface.rendered canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Use my location' }).click()
  await expect(page.getByText(/does not share your location/)).toBeVisible()
  const { width, height } = page.viewportSize()!
  const x = width / 2
  const y = height * (isMobile ? 0.4 : 0.35)
  // Turning the globe does not choose a place.
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 60, y + 10, { steps: 4 })
  await page.mouse.up()
  await expect(page.getByRole('button', { name: 'Use my location' })).toBeVisible()
  await page.mouse.click(x, y)
  await expect(page.getByRole('button', { name: 'Change place' })).toBeVisible()
  await expect(page.locator('.observer-mark')).toHaveClass(/visible/)
  await page.getByRole('button', { name: 'Change place' }).click()
  await expect(page.getByRole('button', { name: 'Use my location' })).toBeVisible()
  await expect(page.locator('.observer-overlay')).toBeHidden()
})

test('fills the coming year with more than full Moons', async ({ page }) => {
  await arrive(page)
  await page.getByRole('combobox', { name: 'Show' }).selectOption('Next year')
  for (const name of ['Full Moon', /eclipse of the Sun|solar eclipse/i, 'Perseids', /equinox/i])
    await expect(rows(page).filter({ hasText: name }).first()).toBeVisible()
  // Days follow each other, although showers begin weeks before their peak.
  const days = await page.locator('.calendar-day h2').allTextContents()
  const dates = days.map((text) => Date.parse(`${text} UTC`))
  expect(dates).toEqual([...new Set(dates)].sort((a, b) => a - b))
  await rows(page).filter({ hasText: 'Perseids' }).first().click()
  await expect(title(page, 'Perseids')).toBeFocused()
  await expect(page.getByText(/origin climbs to/)).toBeVisible()
  const scrolled = () => page.locator('.moments').evaluate((el) => el.scrollTop)
  expect(await scrolled()).toBe(0)
  await expect(clockText(page)).not.toContainText('18:00:00')
  await page.keyboard.press('Escape')
  await expect(rows(page).filter({ hasText: 'Perseids' })).toBeInViewport()
})

test('opens a pass in the scene, replays it and returns to now', async ({ page }) => {
  await arrive(page)
  await issOnly(page)
  const { rise, culmination, set } = passes[0]!
  await rows(page).first().click()
  await expect(page.getByRole('heading', { name: 'ISS pass', exact: true })).toBeFocused()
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
  await expect(rows(page).filter({ hasText: 'ISS' }).first()).toBeVisible()
})

test('orders passes by distance from the Moon', async ({ page }) => {
  await arrive(page)
  await page.getByRole('button', { name: 'ISS near the Moon' }).click()
  const ranked = rankByMoon(passes)
  await expect(rows(page)).toHaveCount(ranked.length)
  await expect(rows(page).first()).toContainText(
    time(ranked[0]!.visible?.start ?? ranked[0]!.rise.utc).slice(0, 5),
  )
  await expect(rows(page).first()).toContainText('from the Moon')
})

test('recalculates an open pass from new orbital data and stops a replay', async ({ page }) => {
  await arrive(page)
  await issOnly(page)
  await rows(page).first().click()
  await page.getByRole('button', { name: 'Replay the pass' }).click()
  // A jump, because `runFor` would draw every frame of these 15 seconds.
  await page.clock.fastForward(15_000)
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
  await expect(rows(page).filter({ hasText: 'ISS' })).toHaveCount(0)
  await page.route('**/data/orbits/stations.json', (route) => route.fulfill({ status: 404 }))
  await page.reload()
  await expect(page.getByText(/The orbital data could not load/)).toBeVisible()
  await expect(rows(page).filter({ hasText: 'Full Moon' })).toHaveCount(1)
  await expect(rows(page).filter({ hasText: 'ISS' })).toHaveCount(0)
})

test('groups events by day in the chosen time zone', async ({ page }) => {
  await arrive(page)
  const moon = skyEvents(now, now + 31 * day).find(({ kind }) => kind === 'full-moon')!.utc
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
  await expect.poll(() => rows(page).count()).toBeGreaterThan(20)
  await page.locator('input[type="datetime-local"]').fill('2026-12-26T06:00')
  await range.selectOption('Next week')
  await expect.poll(() => rows(page).count()).toBeLessThan(5)
  await range.selectOption('Next month')
  await rows(page).first().click()
  await expect(clockText(page)).not.toContainText('06:00:00')
  await page.keyboard.press('Escape')
  await expect(clockText(page)).toContainText('06:00:00')
})

test('gives the time back when an event is left for another module', async ({ page }) => {
  await arrive(page, null)
  const foot = page.locator('.time-foot strong')
  await rows(page).first().click()
  await expect(clockText(page)).not.toContainText('18:00:00')
  await page.getByRole('link', { name: 'Orbital' }).first().click()
  await expect(page).toHaveURL(/\/orbital$/)
  await expect(foot).toHaveText('Live')
  await expect(clockText(page)).toContainText('18:00:00')

  // The browser's own back button and a paused time of one's own.
  await page.getByRole('link', { name: /Moments in the sky/ }).click()
  await page.locator('input[type="datetime-local"]').fill('2026-12-26T06:00')
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await rows(page).first().click()
  await expect(clockText(page)).not.toContainText('06:00:00')
  await page.goBack()
  await expect(page).toHaveURL(/\/orbital$/)
  await expect(foot).toHaveText('Paused')
  await expect(clockText(page)).toContainText('06:00:00')
})

const shared = (page: Page) => page.getByRole('textbox', { name: /^Link to this/ })

test('shares a pass without the place unless it is ticked', async ({ page, browser, isMobile }) => {
  await arrive(page)
  await expect(page.getByRole('button', { name: /^Share this/ })).toHaveCount(0)
  await issOnly(page)
  await rows(page).first().click()
  const top = time(passes[0]!.culmination.utc)
  await page.getByRole('button', { name: 'Share this pass' }).click()
  await expect(shared(page)).toHaveValue(
    new RegExp(`/orbital/moments\\?v=1&event=iss-pass&t=2026-12-2\\dT${top}Z&epoch=[^&]+Z$`),
  )
  const without = await shared(page).inputValue()
  const consent = page.getByRole('checkbox', { name: /Include the place/ })
  await consent.check()
  await expect(shared(page)).toHaveValue(`${without}&from=51.48,0.00`)
  const link = await shared(page).inputValue()
  const size = page.viewportSize()!
  for (const [width, height] of isMobile
    ? [
        [740, 300],
        [360, 560],
      ]
    : [[1024, 600]]) {
    // prettier-ignore
    await page.setViewportSize({ width: width!, height: height! })
    await expect(page.locator('.share-panel')).toBeInViewport({ ratio: 1 })
  }
  await page.setViewportSize(size)
  // The consent is for one link only.
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Share this pass' }).click()
  await expect(consent).not.toBeChecked()

  // Another reader, who has a place far away.
  const reader = await browser.newContext({ viewport: page.viewportSize(), isMobile })
  const other = await reader.newPage()
  await other.clock.setFixedTime(now)
  await arrive(other, { latitude: -33.87, longitude: 151.21, height: 0 })
  await other.goto(link)
  await expect(other).toHaveURL(/\/orbital\/moments$/)
  await expect(title(other, 'ISS pass')).toBeVisible()
  await expect(other.locator('.place-line')).toContainText('51.48° N')
  await expect(other.locator('.observer-mark')).toHaveText('Place from the link')
  await expect(clockText(other)).toContainText(top)
  // Found again to the second. The search itself differs by some milliseconds.
  await expect(other.locator('.pass-points time').nth(1)).toHaveAttribute(
    'datetime',
    new RegExp(`T${top}`),
  )
  await expect(other.getByText(/Recalculated/)).toHaveCount(0)
  // The reader's own place stays as it was.
  await other.getByRole('button', { name: 'Use my place' }).click()
  await expect(other.locator('.place-line')).toContainText('33.87° S')
  await expect(other.getByText('does not pass over this place at that time')).toBeVisible()
  await other.getByRole('button', { name: 'Calendar' }).click()
  await expect(other.locator('.time-foot strong')).toHaveText('Live')
  await expect(other.locator('.place-line')).toContainText('33.87° S')
  await reader.close()
})

test('explains links whose pass has changed, is out of reach or needs a place', async ({
  page,
}) => {
  await arrive(page, null)
  const { culmination } = passes[0]!
  const t = (utc: number) => new Date(utc).toISOString().slice(0, 19) + 'Z'
  const pass = (utc: number, rest = '') =>
    `/orbital/moments?v=1&event=iss-pass&t=${t(utc)}&epoch=2026-12-20T00:00:00Z${rest}`
  await page.goto(pass(culmination.utc - 30_000, '&from=51.48,0.00'))
  await expect(
    page.getByText(/Recalculated from new orbital data. The highest point is now 3[01] s later/),
  ).toBeVisible()
  await page.goto(pass(now + 30 * day, '&from=51.48,0.00'))
  await expect(page.getByText(/This pass cannot be calculated/)).toBeVisible()
  await page.goto(pass(culmination.utc))
  await expect(title(page, 'ISS pass')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Use my location' })).toBeVisible()

  await page.goto('/orbital/moments?v=1&event=full-moon&t=2026-12-24T01:28:00Z&from=99,0')
  await expect(title(page, 'Full Moon')).toBeVisible()
  await expect(page.getByText('A part of this link was invalid')).toBeVisible()
  await page.goto('/orbital/moments?v=1&event=comet&t=2026-12-24T01:28:00Z')
  await expect(title(page, 'Moments')).toBeVisible()
  await expect(page.getByText('This link is damaged or too new')).toBeVisible()
  await expect(page.locator('.time-foot strong')).toHaveText('Live')
})

test('reopens a transit of the Moon that was filmed in 2003', async ({ page }) => {
  const { elements, camera } = JSON.parse(
    readFileSync('src/domain/moments/transit.fixture.json', 'utf8'),
  ) as { elements: unknown; camera: { latitude: number; longitude: number } }
  await page.route('**/data/orbits/stations.json', (route) =>
    route.fulfill({ json: snapshot(elements) }),
  )
  const from = `${camera.latitude.toFixed(2)},${camera.longitude.toFixed(2)}`
  await page.goto(`/orbital/moments?v=1&event=iss-pass&t=2003-11-08T08:16:00Z&from=${from}`)
  await expect(page.getByText(/Possible Moon transit at 08:16:\d\d/)).toBeVisible()
  await expect(page.locator('.pass-detail > p').first()).toHaveText(/8 Nov 2003/)
  await expect(page.getByRole('img', { name: /Sky chart/ })).toBeVisible()
})

test('keeps the text clear of the controls and the clock', async ({ page, isMobile }) => {
  await arrive(page)
  await issOnly(page)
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
