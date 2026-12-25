import { test, expect } from '@playwright/test'
import { dragGlobe } from './drag'

test('reveals the menu globe with its surface already drawn', async ({ page, isMobile }) => {
  const detailRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/textures/cover-')) detailRequests.push(request.url())
  })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'deviceMemory', { value: 8 })
    // Sample the frame when the fade starts, before the WebGL buffer is cleared.
    const observer = new MutationObserver(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('.surface.rendered canvas')
      if (!canvas) return
      observer.disconnect()
      const pixel = document.createElement('canvas').getContext('2d')!
      pixel.drawImage(
        canvas,
        Math.floor(canvas.width / 2),
        Math.floor(canvas.height / 2),
        1,
        1,
        0,
        0,
        1,
        1,
      )
      canvas.dataset.firstAlpha = String(pixel.getImageData(0, 0, 1, 1).data[3])
      canvas.dataset.firstPose = canvas.closest<HTMLElement>('.surface')!.style.transform
    })
    observer.observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] })
  })
  await page.goto('/')
  const canvas = page.locator('.surface.rendered canvas')
  await expect(canvas).toHaveAttribute('data-first-alpha', '255')
  expect(detailRequests).toHaveLength(isMobile ? 0 : 2)
  const width = await canvas.evaluate((el) => (el as HTMLCanvasElement).width)
  if (!isMobile) expect(width).toBeGreaterThan(page.viewportSize()!.width)
  const pose = await canvas.getAttribute('data-first-pose')
  expect(pose).toBeTruthy()
  await expect(page.locator('.surface')).toHaveCSS('opacity', '1')
  expect(await page.locator('.surface').evaluate((el) => (el as HTMLElement).style.transform)).toBe(
    pose,
  )
})

test('keeps the download before the first globe within budget', async ({ page, isMobile }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'deviceMemory', { value: 8 }))
  const files = new Map<string, Promise<number>>()
  page.on('requestfinished', (request) => {
    const size = request.sizes().then((s) => s.responseHeadersSize + s.responseBodySize)
    files.set(new URL(request.url()).pathname, size)
  })
  await page.goto('/')
  await expect(page.locator('.surface.rendered')).toBeVisible()
  const sizes = await Promise.all([...files.values()])
  const megabytes = sizes.reduce((total, size) => total + size, 0) / 1e6
  // Catches a listener that silently misses the maps or the Cesium bundle.
  expect(megabytes).toBeGreaterThan(2)
  // Measured at 3.8 MB and 6.0 MB. The hard limit in PLAN.md is 8 MB.
  expect(megabytes).toBeLessThan(isMobile ? 4.5 : 7)
})

test('loads the menu detail only after a direct visit to Earth is visible', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'deviceMemory', { value: 8 })
    const original = window.fetch
    window.fetch = (input, init) => {
      if (
        String(input).includes('/textures/cover-') &&
        !document.querySelector('.surface.rendered')
      )
        document.documentElement.dataset.early = 'yes'
      return original(input, init)
    }
  })
  const water = page.waitForResponse('**/textures/earth-water.webp')
  await page.goto('/earth')
  await water
  await expect(page.locator('.surface.rendered')).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-early')
  await page.getByRole('link', { name: 'Modules' }).click()
  await expect(page.locator('.surface')).toHaveCSS('--cover', '1')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('keeps the globe usable without the regional maps', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 844, height: 390 })
  await page.addInitScript(() => Object.defineProperty(navigator, 'deviceMemory', { value: 8 }))
  let failed = false
  await page.route('**/textures/cover-*.webp', (route) => {
    failed = true
    return route.abort()
  })
  await page.goto('/')
  await expect(page.locator('.surface.rendered canvas')).toBeVisible()
  expect(failed).toBe(true)
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('opens Earth, reuses the canvas and loads its assets locally', async ({ page, baseURL }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (response) => {
    if (
      response.status() >= 400 ||
      (response.url().endsWith('.json') && response.headers()['content-type']?.includes('html'))
    )
      errors.push(response.url())
  })
  await page.route('**/*', (route) => {
    const url = route.request().url()
    if (url.startsWith(baseURL + '/')) return route.continue()
    errors.push(url)
    return route.abort()
  })
  await page.goto('/')
  await expect(page.getByRole('navigation')).toBeVisible()
  const canvas = page.locator('canvas')
  await expect(canvas).toBeVisible()
  await expect(page.locator('.surface.rendered')).toBeVisible()
  await canvas.evaluate((el) => el.setAttribute('data-original', 'yes'))
  await page.getByRole('link', { name: 'Earth' }).click()
  await expect(page).toHaveURL(/\/earth$/)
  const origin = page.getByText('27.00° N / 28.00° E')
  await expect(origin).toBeVisible()
  await dragGlobe(page, 80, 30)
  await expect(origin).toBeHidden()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await page.getByRole('button', { name: 'Reset view' }).click()
  await expect(origin).toBeVisible()
  await page.getByRole('link', { name: 'Modules' }).click()
  await expect(page.locator('.surface')).toHaveCSS('--cover', '1')
  await expect(canvas).toHaveAttribute('data-original', 'yes')
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('allows an in-flight return and respects reduced motion', async ({ page }) => {
  await page.goto('/')
  const surface = page.locator('.surface.rendered')
  await expect(surface).toHaveCSS('--cover', '1')
  await page.getByRole('link', { name: 'Earth' }).click()
  await expect(surface).not.toHaveCSS('--cover', '1')
  await page.goBack()
  await expect(surface).toHaveCSS('--cover', '1')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('link', { name: 'Earth' }).click()
  await expect(surface).toHaveCSS('--cover', '0', { timeout: 1000 })
  await expect(page.getByRole('button', { name: 'Reset view' })).toBeEnabled()
})

test('lists the working modules and the next planned one', async ({ page }) => {
  await page.goto('/')
  const menu = page.getByRole('navigation', { name: 'Modules' })
  await expect(menu.getByRole('listitem')).toHaveText([
    'Earth',
    'Orbital',
    'Moments',
    'Director',
    'SkyComing next',
  ])
  await expect(menu.getByRole('link')).toHaveCount(4)
})

test('supports the information dialog with the keyboard', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'About Atlas' }).press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('keeps navigation available if imagery fails', async ({ page }) => {
  await page.route('**/textures/earth.webp', (route) => route.abort())
  await page.goto('/earth')
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByRole('link', { name: 'Modules' }).click()
  await expect(page.getByRole('navigation')).toBeVisible()
})

test('pauses, seeks and returns the shared clock to live', async ({ page, isMobile }) => {
  await page.clock.setFixedTime(new Date('2026-12-21T12:00:00Z'))
  await page.goto('/earth')
  const bar = page.getByRole('group', { name: 'Simulation time' })
  const header = page.locator('header time')
  const expand = bar.getByRole('button', { name: 'Time controls' })
  if (isMobile) await expand.click()
  await expect(bar.getByText('Live', { exact: true })).toBeVisible()
  await expect(header).toHaveText('12:00:00 UTC')
  await bar.getByRole('button', { name: 'Pause' }).click()
  await expect(bar.getByText('Paused', { exact: true })).toBeVisible()
  await bar.locator('input[type="datetime-local"]').fill('1969-07-20T20:17')
  await expect(
    bar.getByRole('button', { name: 'Change date and time, now 1969-07-20 20:17:00 UTC' }),
  ).toBeVisible()
  await expect(header).toHaveAttribute('datetime', '1969-07-20T20:17:00.000Z')
  await bar.getByRole('radio', { name: '1 day' }).check()
  await page.getByRole('link', { name: 'Modules' }).click()
  await expect(header).toHaveAttribute('datetime', '1969-07-20T20:17:00.000Z')
  await page.getByRole('link', { name: 'Earth' }).click()
  if (isMobile) await expand.click()
  await expect(bar.getByRole('radio', { name: '1 day' })).toBeChecked()
  const ruler = bar.getByRole('slider', { name: 'Scrub through time' })
  await ruler.press('PageUp')
  await expect(header).toHaveAttribute('datetime', '1969-07-27T20:17:00.000Z')
  await bar.getByRole('button', { name: 'Return to now' }).click()
  await expect(bar.getByText('Live', { exact: true })).toBeVisible()
  await expect(header).toHaveText('12:00:00 UTC')
})

test('keeps the globe clear of the time panel on phones', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The panel is always open on larger screens.')
  // The longest date there is makes the panel's first row the tightest.
  await page.clock.install({ time: new Date('2026-09-30T12:00:00Z') })
  await page.setViewportSize({ width: 360, height: 660 })
  await page.goto('/earth')
  await expect(page.locator('.surface.rendered canvas')).toBeVisible()
  const bar = page.getByRole('group', { name: 'Simulation time' })
  // The default view centres a globe with a radius of 37 % of the shorter side.
  const globeBottom = 660 / 2 + 360 * 0.37
  expect((await bar.boundingBox())!.y).toBeGreaterThan(globeBottom)
  await expect(bar.getByRole('slider')).toBeHidden()
  const expand = bar.getByRole('button', { name: 'Time controls' })
  await expand.click()
  await expect(expand).toHaveAttribute('aria-expanded', 'true')
  await expect(bar.getByRole('slider')).toBeVisible()
  // Pausing adds a button, which makes the panel taller.
  await bar.getByRole('button', { name: 'Pause' }).click()
  const settings = page.getByRole('button', { name: 'Display' })
  for (const height of [660, 600, 560]) {
    await page.setViewportSize({ width: 360, height })
    await expect
      .poll(async () => {
        const button = (await settings.boundingBox())!
        return (await bar.boundingBox())!.y - button.y - button.height
      })
      .toBeGreaterThan(0)
  }
  await expand.click()
  await expect(bar.getByRole('slider')).toBeHidden()
})

test('lights Earth for the selected time', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-21T10:00:00Z'))
  await page.goto('/earth')
  const surface = page.locator('.surface.rendered')
  await expect(surface).toHaveAttribute('data-subsolar', '-23.4,29.5')
  const bar = page.getByRole('group', { name: 'Simulation time' })
  await bar.getByRole('button', { name: 'Pause' }).click()
  await bar.locator('input[type="datetime-local"]').fill('2026-06-21T22:00')
  await expect(surface).toHaveAttribute('data-subsolar', /^23\.4,-149\.[4-6]$/)
})

test('remembers the display quality between visits', async ({ page }) => {
  await page.goto('/earth')
  await expect(page.locator('.surface.rendered canvas')).toBeVisible()
  const toggle = page.getByRole('button', { name: 'Display' })
  await toggle.click()
  await page.getByRole('radio', { name: /Low/ }).check()
  await page.keyboard.press('Escape')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(toggle).toBeFocused()
  await page.reload()
  await expect(page.locator('.surface.rendered canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Display' }).click()
  await expect(page.getByRole('radio', { name: /Low/ })).toBeChecked()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('names and outlines the country under the pointer or a tap', async ({ page, isMobile }) => {
  const loaded = page.waitForResponse('**/data/countries.json')
  await page.goto('/earth?v=1&at=24,29,20000')
  await expect(page.locator('.surface.rendered canvas')).toBeVisible()
  await loaded
  const name = page.locator('.country-name')
  const outline = page.locator('.country-outline')
  await expect(name).toHaveCSS('opacity', '0')
  const { width, height } = page.viewportSize()!
  const point = (x: number, y: number) =>
    isMobile ? page.touchscreen.tap(x, y) : page.mouse.move(x, y)
  await point(width / 2, height / 2)
  await expect(name).toHaveText('Egypt')
  await expect(name).toHaveCSS('opacity', '1')
  await expect(outline).toHaveCSS('opacity', '1')
  // Space beside the globe has no name.
  await point(width / 2, isMobile ? 240 : 20)
  await expect(name).toHaveCSS('opacity', '0')
  await page.getByRole('button', { name: 'Display' }).click()
  await page.getByRole('checkbox', { name: 'Country names' }).uncheck()
  await page.keyboard.press('Escape')
  await point(width / 2, height / 2)
  await expect(outline).toHaveCSS('opacity', '1')
  await expect(name).toHaveCSS('opacity', '0')
  await page.getByRole('button', { name: 'Display' }).click()
  await page.getByRole('checkbox', { name: 'Country borders' }).uncheck()
  await expect(outline).toHaveCSS('opacity', '0')
  await page.reload()
  await page.getByRole('button', { name: 'Display' }).click()
  await expect(page.getByRole('checkbox', { name: 'Country names' })).not.toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Country borders' })).not.toBeChecked()
})

test('finds a tiny country from beside it', async ({ page, isMobile }) => {
  const loaded = page.waitForResponse('**/data/countries.json')
  await page.goto('/earth?v=1&at=43.94,12.46,1500')
  await expect(page.locator('.surface.rendered canvas')).toBeVisible()
  await loaded
  const { width, height } = page.viewportSize()!
  const [x, y] = [width / 2 + 9, height / 2 - 6]
  if (isMobile) await page.touchscreen.tap(x, y)
  else await page.mouse.move(x, y)
  await expect(page.locator('.country-name')).toHaveText('San Marino')
  await expect(page.locator('.country-outline')).toHaveCSS('opacity', '1')
})

test('keeps Earth usable without the country names', async ({ page }) => {
  await page.route('**/data/countries.json', (route) => route.abort())
  const failed = page.waitForEvent('requestfailed')
  await page.goto('/earth')
  await failed
  await expect(page.locator('.surface.rendered canvas')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeEnabled()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('opens a shared scene and shares it again', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-21T12:00:00Z'))
  await page.goto('/earth?v=1&t=1969-07-20T20:17:40Z&at=48.15,17.11,9000')
  await expect(page).toHaveURL(/\/earth$/)
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /now 1969-07-20 20:17:40 UTC/ })).toBeVisible()
  await expect(page.locator('.readout .micro')).toHaveText(/48\.15° N\s+\/\s+17\.11° E/)

  await page.getByRole('button', { name: 'Share this view' }).click()
  const link = page.getByRole('textbox', { name: 'Link to this view' })
  await expect(link).toHaveValue(
    /\/earth\?v=1&t=1969-07-20T20:17:40Z&at=48\.15,17\.11,(899\d|900\d)$/,
  )

  // A live clock shares the reader's current time instead of an instant.
  await page.keyboard.press('Escape')
  await page.goto('/earth')
  await page.getByRole('button', { name: 'Share this view' }).click()
  await expect(link).toHaveValue(/\?v=1&t=now&at=27\.00,28\.00,\d+$/)
})

test('ignores the invalid parts of a shared link', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-21T12:00:00Z'))
  await page.goto('/earth?v=1&t=yesterday&at=1,2')
  await expect(
    page.getByRole('status').filter({ hasText: 'Parts of this link were invalid' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
  await expect(page.locator('.readout .micro')).toHaveText(/27\.00° N\s+\/\s+28\.00° E/)
  await expect(page.getByRole('alert')).toHaveCount(0)
})
