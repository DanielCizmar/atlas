import { test, expect } from '@playwright/test'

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
  const viewport = page.viewportSize()!
  const x = viewport.width / 2
  const y = viewport.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 80, y + 30, { steps: 10 })
  await page.mouse.up()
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

test('supports the information dialog with the keyboard', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'About Atlas' }).press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('keeps navigation available if imagery fails', async ({ page }) => {
  await page.route('**/textures/earth.jpg', (route) => route.abort())
  await page.goto('/earth')
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByRole('link', { name: 'Modules' }).click()
  await expect(page.getByRole('navigation')).toBeVisible()
})
