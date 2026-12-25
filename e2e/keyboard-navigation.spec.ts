import AxeBuilder from '@axe-core/playwright'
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
    throw new Error('Keyboard fixture server did not start')
  }
  fixtureUrl = `http://127.0.0.1:${address.port}/e2e/fixtures/keyboard-navigation.html`
})

test.afterAll(async () => {
  if (server) await server.close()
})

test.beforeEach(async ({ page }) => {
  await page.goto(fixtureUrl)
  await expect(page.getByRole('region', { name: 'Sections' })).toBeVisible()
})

test('has no axe violations with accessible navigation enabled', async ({
  page
}) => {
  await page.goto(`${fixtureUrl}?accessible`)

  const results = await new AxeBuilder({ page }).analyze()

  expect(results.violations).toEqual([])
})

test('preserves focus and active state across keyboard control activation', async ({
  page
}) => {
  await page.goto(`${fixtureUrl}?accessible`)

  const secondNavigation = page.getByRole('button', {
    name: 'Second section'
  })
  await secondNavigation.focus()
  await page.keyboard.press('Enter')

  await expect(secondNavigation).toBeFocused()
  await expect(secondNavigation).toHaveAttribute('aria-current', 'page')
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(0)

  const firstIndicator = page.getByRole('button', { name: 'Page 1' })
  const scrollerTop = await page
    .locator('#root')
    .evaluate((element) => element.getBoundingClientRect().top + window.scrollY)
  await firstIndicator.focus()
  await page.keyboard.press('Space')

  await expect(firstIndicator).toBeFocused()
  await expect(firstIndicator).toHaveAttribute('aria-current', 'page')
  await expect(secondNavigation).not.toHaveAttribute('aria-current')
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeCloseTo(scrollerTop, 0)
})

test('allows native wheel scrolling when automatic scrolling is disabled', async ({
  page
}) => {
  await page.goto(`${fixtureUrl}?native&legacy&accessible`)
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, 250)
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(100)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(600)

  const second = page.getByRole('button', { name: 'Second section' })
  await second.click()
  await expect(second).toHaveAttribute('aria-current', 'page')
  const pageTop = await page.evaluate(() => {
    const scroller = document.getElementById('root')?.firstElementChild
    if (!scroller) throw new Error('Missing scroller')
    return scroller.getBoundingClientRect().top + window.scrollY
  })
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeCloseTo(pageTop + 720, 0)
})

test('scopes keys to the focused scroller and synchronizes native scrolling', async ({
  page
}) => {
  const region = page.getByRole('region', { name: 'Sections' })
  const indicators = region
    .locator(':scope > div')
    .last()
    .locator(':scope > div')

  const nativePage = await page.context().newPage()
  await nativePage.setContent(
    '<button>Outside</button><main style="height:3000px"></main>'
  )
  await nativePage.getByRole('button', { name: 'Outside' }).focus()
  await nativePage.keyboard.press('ArrowDown')
  await nativePage.waitForTimeout(300)
  const nativeScroll = await nativePage.evaluate(() => window.scrollY)
  await nativePage.close()

  await page.getByRole('button', { name: 'Outside control' }).focus()
  await page.keyboard.press('ArrowDown')
  if (nativeScroll > 0) {
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(0)
  }
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(200)

  await page.evaluate(() => window.scrollTo(0, 800))
  await expect(indicators.nth(1)).toHaveCSS(
    'background-color',
    'rgb(255, 0, 0)'
  )
  const pageTop = await region.evaluate(
    (element) => element.getBoundingClientRect().top + window.scrollY
  )
  await region.evaluate((element: HTMLElement) =>
    element.focus({ preventScroll: true })
  )
  await page.keyboard.press('PageDown')
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeCloseTo(pageTop + 1440, 0)
  await expect(indicators.nth(2)).toHaveCSS(
    'background-color',
    'rgb(255, 0, 0)'
  )
})

test('preserves Tab, modified keys, nested scrolling and wheel locking', async ({
  page,
  browserName
}) => {
  const region = page.getByRole('region', { name: 'Sections' })
  const nested = page.getByLabel('Nested content')
  const tab =
    browserName === 'webkit' && process.platform === 'darwin'
      ? 'Alt+Tab'
      : 'Tab'
  await page.keyboard.press(tab)
  await expect(
    page.getByRole('button', { name: 'Outside control' })
  ).toBeFocused()
  await page.keyboard.press(tab)
  await expect(region).toBeFocused()
  await page.keyboard.press('Shift+ArrowDown')
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(200)

  await page.keyboard.press(tab)
  await expect(nested).toBeFocused()
  const before = await page.evaluate(() => window.scrollY)
  await page.keyboard.press('PageDown')
  await expect
    .poll(() => nested.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0)
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => window.scrollY)).toBe(before)

  await page.reload()
  await page.evaluate(() => window.scrollTo(0, 0))
  await region.evaluate((element: HTMLElement) =>
    element.focus({ preventScroll: true })
  )
  const pageTop = await region.evaluate(
    (element) => element.getBoundingClientRect().top + window.scrollY
  )
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, 2200)
  await page.mouse.wheel(0, 2200)
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeCloseTo(pageTop + 720, 0)
})

test('activates accessible controls by keyboard without moving focus', async ({
  page,
  browserName
}) => {
  await page.goto(`${fixtureUrl}?accessible`)
  const secondNav = page.getByRole('button', { name: 'Second section' })
  const firstNav = page.getByRole('button', { name: 'First section' })
  const firstIndicator = page.getByRole('button', {
    name: 'Page 1',
    exact: true
  })
  const secondIndicator = page.getByRole('button', {
    name: 'Page 2',
    exact: true
  })
  const region = page.getByRole('region', { name: 'Sections' })
  const pageTop = await region.evaluate(
    (element) => element.getBoundingClientRect().top + window.scrollY
  )
  await expect(secondIndicator).toHaveCSS('width', '24px')
  await expect(secondIndicator).toHaveCSS('height', '24px')

  const tab =
    browserName === 'webkit' && process.platform === 'darwin'
      ? 'Alt+Tab'
      : 'Tab'
  await page.keyboard.press(tab)
  await page.keyboard.press(tab)
  await page.keyboard.press(tab)
  await page.keyboard.press(tab)
  await expect(firstIndicator).toBeFocused()
  await page.keyboard.press(tab)
  await expect(secondIndicator).toBeFocused()
  expect(
    await secondIndicator.evaluate((element) =>
      element.matches(':focus-visible')
    )
  ).toBe(true)
  expect(
    await secondIndicator.evaluate(
      (element) => getComputedStyle(element).outlineStyle
    )
  ).not.toBe('none')
  await page.keyboard.press('Space')
  await expect(secondIndicator).toBeFocused()
  await expect(secondNav).toHaveAttribute('aria-current', 'page')
  await expect(secondIndicator).toHaveAttribute('aria-current', 'page')
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeCloseTo(pageTop + 720, 0)

  await page.keyboard.press(tab)
  await page.keyboard.press(tab)
  await expect(firstNav).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(firstNav).toBeFocused()
  await expect(firstIndicator).toHaveAttribute('aria-current', 'page')
  await expect(firstNav).toHaveAttribute('aria-current', 'page')
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeCloseTo(pageTop, 0)

  await page.evaluate((top) => window.scrollTo(0, top), pageTop + 720)
  await expect(secondNav).toHaveAttribute('aria-current', 'page')
  await expect(secondIndicator).toHaveAttribute('aria-current', 'page')
  await expect(firstNav).toBeFocused()
})

test('respects reduced motion for navigation even with smooth scrolling CSS', async ({
  page
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(`${fixtureUrl}?accessible&respectMotion&smooth`)
  const region = page.getByRole('region', { name: 'Sections' })
  const pageTop = await region.evaluate(
    (element) => element.getBoundingClientRect().top + window.scrollY
  )
  const position = await page
    .getByRole('button', { name: 'Second section' })
    .evaluate((element: HTMLButtonElement) => {
      element.click()
      return window.scrollY
    })
  expect(position).toBeCloseTo(pageTop + 720, 0)
})

for (const scenario of [
  {
    name: 'not requested',
    preference: 'no-preference',
    query: '&respectMotion'
  },
  { name: 'not enabled', preference: 'reduce', query: '' }
] as const) {
  test(`keeps smooth scrolling when reduced motion is ${scenario.name}`, async ({
    page
  }) => {
    await page.emulateMedia({ reducedMotion: scenario.preference })
    await page.goto(`${fixtureUrl}?accessible&smooth${scenario.query}`)
    const region = page.getByRole('region', { name: 'Sections' })
    const pageTop = await region.evaluate(
      (element) => element.getBoundingClientRect().top + window.scrollY
    )
    const position = await page
      .getByRole('button', { name: 'Second section' })
      .evaluate((element: HTMLButtonElement) => {
        element.click()
        return window.scrollY
      })
    expect(position).toBeLessThan(pageTop + 720)
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeCloseTo(pageTop + 720, 0)
  })
}

test('preserves the active page on viewport height changes when enabled', async ({
  page
}) => {
  await page.goto(`${fixtureUrl}?accessible&realign`)
  const region = page.getByRole('region', { name: 'Sections' })
  const secondNav = page.getByRole('button', { name: 'Second section' })
  const pageTop = await region.evaluate(
    (element) => element.getBoundingClientRect().top + window.scrollY
  )

  await secondNav.click()
  await expect
    .poll(async () =>
      Math.abs((await page.evaluate(() => window.scrollY)) - (pageTop + 720))
    )
    .toBeLessThan(1)
  await page.setViewportSize({ width: 1280, height: 360 })
  await expect
    .poll(async () =>
      Math.abs((await page.evaluate(() => window.scrollY)) - (pageTop + 360))
    )
    .toBeLessThan(1)
  await expect(secondNav).toHaveAttribute('aria-current', 'page')

  await page.setViewportSize({ width: 1100, height: 360 })
  await expect
    .poll(async () =>
      Math.abs((await page.evaluate(() => window.scrollY)) - (pageTop + 360))
    )
    .toBeLessThan(1)
  await expect(secondNav).toHaveAttribute('aria-current', 'page')
  await page.setViewportSize({ width: 1100, height: 600 })
  await expect
    .poll(async () =>
      Math.abs((await page.evaluate(() => window.scrollY)) - (pageTop + 600))
    )
    .toBeLessThan(1)
  await expect(secondNav).toHaveAttribute('aria-current', 'page')

  await page.setViewportSize({ width: 390, height: 812 })
  await expect
    .poll(async () =>
      Math.abs((await page.evaluate(() => window.scrollY)) - (pageTop + 812))
    )
    .toBeLessThan(1)
  await expect(secondNav).toHaveAttribute('aria-current', 'page')

  await page.setViewportSize({ width: 390, height: 500 })
  await expect
    .poll(async () =>
      Math.abs((await page.evaluate(() => window.scrollY)) - (pageTop + 500))
    )
    .toBeLessThan(1)
  await page.setViewportSize({ width: 375, height: 500 })
  await expect(secondNav).toHaveAttribute('aria-current', 'page')
  expect(
    Math.abs((await page.evaluate(() => window.scrollY)) - (pageTop + 500))
  ).toBeLessThan(1)
})

test('does not navigate an extra page after realigning legacy scrolling', async ({
  page
}) => {
  await page.goto(`${fixtureUrl}?accessible&realign&legacy`)
  const secondNav = page.getByRole('button', { name: 'Second section' })
  const secondPageTop = async () =>
    page.getByText('Second', { exact: true }).evaluate((element) => {
      const page = element.parentElement
      if (!page) throw new Error('Second page wrapper is missing')
      return page.getBoundingClientRect().top + window.scrollY
    })
  const initialPageTop = await secondPageTop()
  await secondNav.click()
  await expect
    .poll(async () =>
      Math.abs((await page.evaluate(() => window.scrollY)) - initialPageTop)
    )
    .toBeLessThan(1)

  await page.setViewportSize({ width: 1280, height: 360 })
  const resizedPageTop = await secondPageTop()
  await expect
    .poll(async () =>
      Math.abs((await page.evaluate(() => window.scrollY)) - resizedPageTop)
    )
    .toBeLessThan(1)
  await page.waitForTimeout(300)
  await expect(secondNav).toHaveAttribute('aria-current', 'page')
  expect(
    Math.abs((await page.evaluate(() => window.scrollY)) - resizedPageTop)
  ).toBeLessThan(1)
})

test('names focused pages and announces repeated keyboard navigation without moving focus', async ({
  page
}) => {
  await page.clock.install()
  await page.goto(`${fixtureUrl}?accessible&focus&announce`)
  const status = page.getByRole('status')
  const region = page.getByRole('region', { name: 'Sections' })
  await expect(status).toBeEmpty()
  await page.getByRole('button', { name: 'Second section' }).focus()
  await page.keyboard.press('Enter')
  const second = page.getByRole('group', { name: 'Page 2 of 3' })
  await expect(second).toBeFocused()
  await expect(second).toHaveAttribute('tabindex', '-1')
  await expect(status).toBeEmpty()
  await expect
    .poll(() =>
      second.evaluate((el) => Math.round(el.getBoundingClientRect().top))
    )
    .toBe(0)
  // Advance beyond the fixture's 150 ms input lock before each new key.
  await page.clock.runFor(200)
  await region.evaluate((el) => el.focus({ preventScroll: true }))
  await page.keyboard.press('ArrowDown')
  await expect(status).toHaveText('Page 3 of 3')
  await expect(region).toBeFocused()
  await page.clock.runFor(200)
  await page.keyboard.press('PageUp')
  await expect(status).toHaveText('Page 2 of 3')
  await expect(region).toBeFocused()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('End and Home jump directly while keeping focus on the region', async ({
  page
}) => {
  await page.goto(`${fixtureUrl}?accessible&focus&unlocked`)
  const region = page.getByRole('region', { name: 'Sections' })
  await region.focus()
  for (const [key, number] of [
    ['End', 3],
    ['Home', 1]
  ] as const) {
    await page.keyboard.press(key)
    await expect(
      page.getByRole('button', { name: `Page ${number}` })
    ).toHaveAttribute('aria-current', 'page')
    await expect(region).toBeFocused()
    await expect(
      region.getByRole('group', { name: `Page ${number} of 3` })
    ).toBeInViewport({ ratio: 0.99 })
  }
})
