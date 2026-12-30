import { expect, test } from '@playwright/test'
import { createServer, type ViteDevServer } from 'vite'

let server: ViteDevServer
let fixtureUrl: string

test.beforeAll(async () => {
  server = await createServer({
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, strictPort: true }
  })
  await server.listen()
  const address = server.httpServer?.address()
  if (!address || typeof address === 'string') {
    throw new Error('Responsive mode fixture server did not start')
  }
  fixtureUrl = `http://127.0.0.1:${address.port}/e2e/fixtures/responsive-mode.html`
})

test.afterAll(async () => {
  if (server) await server.close()
})

test('switches layouts at the breakpoint and keeps the active section', async ({
  page
}) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto(fixtureUrl)

  const firstSection = page.getByTestId('first-section')
  const secondSection = page.getByTestId('second-section')
  const secondNavigation = page.getByRole('button', {
    name: 'Second section'
  })
  const secondPage = secondSection.locator('..')

  await expect(secondPage).toHaveCSS('height', '720px')
  await secondNavigation.click()
  await expect(secondNavigation).toHaveAttribute('aria-current', 'page')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(720)

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(secondNavigation).toHaveAttribute('aria-current', 'page')
  await expect(firstSection.locator('..')).toHaveCSS('height', '844px')
  const secondPageTop = await secondPage.evaluate(
    (element) => element.getBoundingClientRect().top + window.scrollY
  )
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeCloseTo(secondPageTop)

  await page.mouse.move(100, 300)
  await page.mouse.wheel(0, 150)
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeCloseTo(secondPageTop + 150, 0)
  await expect(secondNavigation).toHaveAttribute('aria-current', 'page')

  await page.setViewportSize({ width: 1280, height: 720 })
  await expect(secondPage).toHaveCSS('height', '720px')
  await expect(secondNavigation).toHaveAttribute('aria-current', 'page')
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeCloseTo(720, 0)
})

test('tracks dynamic height changes without a window resize', async ({
  page
}) => {
  await page.setViewportSize({ width: 1024, height: 720 })
  await page.goto(fixtureUrl + '?dynamic')
  const section = page.getByTestId('second-section').locator('..')
  const root = section.locator('..')
  await expect(root).toHaveCSS('--rfps-viewport-height', '100dvh')
  await expect(section).toHaveCSS('height', '720px')
  const nav = page.getByRole('button', { name: 'Second section' })
  await nav.click()
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeCloseTo(720, 0)
  // Simulate mobile browser chrome changing the rendered height independently.
  await root.evaluate((el) =>
    el.style.setProperty('--rfps-viewport-height', '600px')
  )
  await expect(section).toHaveCSS('height', '600px')
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeCloseTo(600, 0)
  await expect(nav).toHaveAttribute('aria-current', 'page')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(section).toHaveCSS('min-height', '600px')
})

test('isolates scroll containers during gestures, navigation and resize', async ({
  page
}) => {
  await page.goto(new URL('scroll-container.html', fixtureUrl).href)
  const left = page.getByRole('region', { name: 'Left' })
  const right = page.getByRole('region', { name: 'Right' })
  const nested = page.locator('#nested')
  await expect(left).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, 50))
  await nested.hover()
  await page.mouse.wheel(0, 120)
  await expect
    .poll(() => nested.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0)
  await expect(left).toHaveJSProperty('scrollTop', 0)
  await nested.evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  await page.mouse.wheel(0, 120)
  await expect(left).toHaveJSProperty('scrollTop', 300)
  await expect(right).toHaveJSProperty('scrollTop', 0)
  await right.press('End')
  await expect(right).toHaveJSProperty('scrollTop', 300)
  await page
    .locator('article')
    .first()
    .evaluate((el) => {
      el.style.height = '240px'
    })
  await expect(left).toHaveJSProperty('scrollTop', 240)
  await page.getByRole('button', { name: 'First', exact: true }).first().click()
  await expect(left).toHaveJSProperty('scrollTop', 0)
  await expect(right).toHaveJSProperty('scrollTop', 300)
  expect(await page.evaluate(() => window.scrollY)).toBe(50)
})

test('horizontal panels track the active page through gestures, resizing and flow', async ({
  page
}) => {
  await page.goto(new URL('scroll-container.html?horizontal', fixtureUrl).href)
  const left = page.getByRole('region', { name: 'Left' })
  const right = page.getByRole('region', { name: 'Right' })
  const panel = page.locator('article').first()
  await expect(left).toBeVisible()
  await panel.evaluate((el) => {
    el.style.width = '360px'
  })
  await left.press('ArrowRight')
  await expect(left).toHaveJSProperty('scrollLeft', 360)
  await expect(left).toHaveJSProperty('scrollTop', 0)
  await panel.evaluate((el) => {
    el.style.width = '300px'
  })
  await expect(left).toHaveJSProperty('scrollLeft', 300)
  await left.press('ArrowLeft')
  await expect(left).toHaveJSProperty('scrollLeft', 0)
  const nested = page.locator('#nested')
  await nested.hover()
  await page.mouse.wheel(0, 100)
  await expect
    .poll(() => nested.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0)
  await expect(left).toHaveJSProperty('scrollLeft', 0)
  await left.hover({ position: { x: 50, y: 230 } })
  await page.mouse.wheel(120, 0)
  await expect(left).toHaveJSProperty('scrollLeft', 300)
  await panel.evaluate((el) => {
    el.style.width = '150px'
  })
  await expect(left).toHaveJSProperty('scrollTop', 300)
  await panel.evaluate((el) => {
    el.style.width = '320px'
  })
  await expect(left).toHaveJSProperty('scrollLeft', 320)
  await expect(right).toHaveJSProperty('scrollTop', 0)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('reports independent progress for horizontal and vertical viewports', async ({
  page
}) => {
  await page.goto(new URL('scroll-container.html?horizontal', fixtureUrl).href)
  const left = page.getByRole('region', { name: 'Left' })
  const right = page.getByRole('region', { name: 'Right' })
  const body = page.locator('body')
  await expect(body).toHaveAttribute('data-left', '0')
  await expect(body).toHaveAttribute('data-right', '0')
  await left.evaluate((el) => {
    el.scrollLeft = el.clientWidth / 4
  })
  await expect
    .poll(() => body.evaluate((el) => Number(el.dataset.left)))
    .toBeCloseTo(0.25, 2)
  await expect(body).toHaveAttribute('data-right', '0')
  await right.evaluate((el) => {
    el.scrollTop = el.clientHeight / 2
  })
  await expect(body).toHaveAttribute('data-right', '0.5')
  await left.press('ArrowRight')
  await expect(body).toHaveAttribute('data-left', '1')
  await expect(body).toHaveAttribute('data-right', '0.5')
  await left.press('ArrowLeft')
  await expect(body).toHaveAttribute('data-left', '0')
})

test('RTL panels keep logical page order across gestures, keys and flow', async ({
  page
}) => {
  await page.goto(new URL('scroll-container.html?rtl', fixtureUrl).href)
  const region = page.getByRole('region', { name: 'Left' })
  const panel = page.locator('article').first()
  const body = page.locator('body')
  await expect(body).toHaveAttribute('data-left', '0')
  await expect(
    panel.getByRole('button', { name: 'First', exact: true })
  ).toHaveAttribute('aria-current', 'page')
  await region.press('ArrowLeft')
  await expect(body).toHaveAttribute('data-left', '1')
  await expect(
    panel.getByRole('button', { name: 'Second', exact: true })
  ).toHaveAttribute('aria-current', 'page')
  await expect
    .poll(() => region.evaluate((el) => el.scrollLeft))
    .toBeLessThan(0)
  await region.press('ArrowRight')
  await expect(body).toHaveAttribute('data-left', '0')
  await region.hover({ position: { x: 50, y: 230 } })
  await page.mouse.wheel(-120, 0)
  await expect(body).toHaveAttribute('data-left', '1')
  await region.press('PageUp')
  await expect(body).toHaveAttribute('data-left', '0')
  await page.mouse.wheel(0, 120)
  await expect(body).toHaveAttribute('data-left', '1')
  await panel.evaluate((el) => {
    el.style.width = '150px'
  })
  await expect(region).toHaveJSProperty('scrollTop', 300)
  await panel.evaluate((el) => {
    el.style.width = '320px'
  })
  await expect(region).toHaveJSProperty('scrollLeft', -320)
  await region.evaluate((el) => {
    el.scrollLeft = -80
  })
  await expect(body).toHaveAttribute('data-left', '0.25')
  await expect(body).toHaveAttribute('data-right', '0')
})

for (const mode of ['horizontal', 'rtl']) {
  test(`Home and End follow document order in ${mode} panels`, async ({
    page
  }) => {
    await page.goto(new URL(`scroll-container.html?${mode}`, fixtureUrl).href)
    const panel = page.getByRole('region', { name: 'Left' })
    const body = page.locator('body')
    await panel.press('End')
    await expect(body).toHaveAttribute('data-left', '1')
    await panel.press('Home')
    await expect(body).toHaveAttribute('data-left', '0')
    await expect(panel).toBeFocused()
    await expect(body).toHaveAttribute('data-right', '0')
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
  })
}

for (const mode of ['vertical', 'horizontal', 'rtl']) {
  test(`loop wraps the ${mode} panel in both directions`, async ({ page }) => {
    await page.goto(
      new URL(`scroll-container.html?loop&${mode}`, fixtureUrl).href
    )
    const region = page.getByRole('region', { name: 'Left' })
    const body = page.locator('body')
    const back =
      mode === 'vertical'
        ? 'ArrowUp'
        : mode === 'rtl'
          ? 'ArrowRight'
          : 'ArrowLeft'
    await region.press(back)
    await expect(body).toHaveAttribute('data-left', '1')
    await expect(region.getByText('Third page')).toBeInViewport()
    await region.hover({ position: { x: 50, y: 230 } })
    if (mode === 'vertical') await page.mouse.wheel(0, 120)
    else await page.mouse.wheel(mode === 'rtl' ? -120 : 120, 0)
    await expect(body).toHaveAttribute('data-left', '0')
    await expect(region.getByText('First page')).toBeInViewport()
    await expect(body).toHaveAttribute('data-right', '0')
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
  })
}

test('applies custom easing to RTL scroll offsets and reaches the target', async ({
  page
}) => {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.goto(new URL('scroll-container.html?rtl&ease-in', fixtureUrl).href)
  const region = page.getByRole('region', { name: 'Left' })
  await region.focus()
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
  await page.keyboard.press('ArrowLeft')
  await page.clock.runFor(50)
  const position = () =>
    region.evaluate((el) => -el.scrollLeft / el.clientWidth)
  // At 50 ms the last 16 ms frame lies between 34 and 50 ms.
  const halfway = await position()
  expect(halfway).toBeGreaterThan(0.1)
  expect(halfway).toBeLessThan(0.26)
  await page.clock.runFor(80)
  expect(await position()).toBeCloseTo(1, 2)
})

test('previous and next buttons navigate their own panel by keyboard', async ({
  page
}) => {
  await page.goto(new URL('scroll-container.html?controls', fixtureUrl).href)
  const previous = page.getByRole('button', {
    name: 'Previous page',
    exact: true
  })
  const next = page.getByRole('button', { name: 'Next page', exact: true })
  await expect(previous).toBeDisabled()
  await next.press('Enter')
  await expect(page.locator('body')).toHaveAttribute('data-left', '1')
  await expect(next).toBeDisabled()
  await previous.press('Space')
  await expect(page.locator('body')).toHaveAttribute('data-left', '0')
  await expect(page.locator('body')).toHaveAttribute('data-right', '0')
})
