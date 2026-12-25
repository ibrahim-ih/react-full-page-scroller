import { test, expect, Page } from '@playwright/test'

const scrollY = (page: Page): Promise<number> =>
  page.evaluate(() => Math.round(window.scrollY))
const viewportHeight = (page: Page): Promise<number> =>
  page.evaluate(() => window.innerHeight)

async function expectPage(page: Page, index: number): Promise<void> {
  const height = await viewportHeight(page)
  await expect.poll(() => scrollY(page)).toBe(index * height)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText(/React Full Page Scroller/)).toBeVisible()
})

test('renders four full-viewport pages and navigation', async ({ page }) => {
  const height = await viewportHeight(page)
  const total = await page.evaluate(() => document.documentElement.scrollHeight)
  expect(total).toBe(height * 4)
  for (const title of ['Home', 'Navigation', 'Indicators', 'Code']) {
    await expect(
      page.locator('.page-nav').getByText(title, { exact: true })
    ).toBeVisible()
  }
  await expectPage(page, 0)
})

test('has no console errors or failed requests on load', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('requestfailed', (r) => problems.push(`failed: ${r.url()}`))
  await page.reload()
  await expect(page.getByText(/React Full Page Scroller/)).toBeVisible()
  expect(problems).toEqual([])
})

test('provides documentation without JavaScript', async ({
  browser,
  baseURL
}) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false
  })
  try {
    const page = await context.newPage()
    await page.goto('/')
    await expect(
      page.getByRole('heading', { name: 'React Full Page Scroller' })
    ).toBeVisible()
    await page.getByRole('link', { name: 'Read the documentation' }).click()
    await expect(page).toHaveURL(/\/docs\.html$/)
    await expect(page.getByRole('heading', { name: 'API' })).toBeVisible()
    await expect(page.getByText('The 0.5.x API supports')).toBeVisible()
    await expect(
      page.getByText('npm install react-full-page-scroller@^0.5.0')
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'New in 0.5.0' })
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'New in 0.4.0' })
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'controlled example' })
    ).toHaveAttribute('href', './?example=controlled')
    await expect(
      page.getByRole('link', { name: 'Try the two-panel demo' })
    ).toHaveAttribute('href', './?example=panels')
    for (const name of [
      'scrollContainer',
      'horizontal',
      'onScrollProgress',
      'focusOnPageChange',
      'announcePageChanges',
      'getPageLabel',
      'useFullPage',
      'onTransitionEnd',
      'dynamicViewport',
      'wheelThreshold',
      'touchThreshold'
    ]) {
      await expect(page.locator('main')).toContainText(name)
    }
    await expect(page.getByText('pageIndex', { exact: true })).toBeVisible()
    await expect(page.getByText('indicatorStyleActive')).toBeVisible()
  } finally {
    await context.close()
  }
})

test('keeps the hero links clear on a short screen', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 660 })
  await expect(
    page.getByRole('link', { name: 'Read the documentation' })
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'View on GitHub' })).toBeVisible()
  await expect(page.locator('.page-hint')).toBeHidden()
})

test('navigation buttons jump to the matching page', async ({ page }) => {
  await page
    .locator('.page-nav')
    .getByText('Indicators', { exact: true })
    .click()
  await expectPage(page, 2)
  await expect(
    page.getByRole('heading', { name: /The details/ })
  ).toBeInViewport()

  // Wait out the one-second scroll lock before navigating again.
  await page.waitForTimeout(1100)
  await page.locator('.page-nav').getByText('Home', { exact: true }).click()
  await expectPage(page, 0)
  await expect(page.getByText(/React Full Page Scroller/)).toBeInViewport()
})

test('scrolls nested content before navigating at its edge', async ({
  page
}) => {
  await page
    .locator('.page-nav')
    .getByText('Navigation', { exact: true })
    .click()
  await expectPage(page, 1)
  await page.waitForTimeout(1100)
  await page.getByText('Try nested scrolling').click()
  const nested = page.getByRole('region', { name: 'Nested scrolling example' })
  await nested.focus()
  await expect(nested).toBeFocused()

  const box = await nested.boundingBox()
  if (!box) throw new Error('Nested scrolling example is not visible')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.wheel(0, 60)
  await expect
    .poll(() => nested.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0)
  await expectPage(page, 1)

  // WebKit can still be applying the first wheel gesture on its scrolling
  // thread. Verify the bottom survives a paint before sending the next one.
  await expect
    .poll(() =>
      nested.evaluate(async (element) => {
        element.scrollTop = element.scrollHeight
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
        return element.scrollHeight - element.clientHeight - element.scrollTop
      })
    )
    .toBeLessThanOrEqual(1)
  await expectPage(page, 1)
  await page.mouse.wheel(0, 150)
  await expectPage(page, 2)
})

test('keeps the nested example usable on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 812 })
  await page
    .locator('.page-nav')
    .getByText('Navigation', { exact: true })
    .click()
  await expectPage(page, 1)
  await page.getByText('Try nested scrolling').click()
  const nested = page.getByRole('region', { name: 'Nested scrolling example' })
  await nested.focus()
  await expect(nested).toBeFocused()
  await expect(nested).toBeInViewport()
  await page.keyboard.press('ArrowDown')
  await expect
    .poll(() => nested.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true)
})

for (const width of [1280, 390]) {
  test(`resolves section links and browser history at ${width}px`, async ({
    page
  }) => {
    await page.setViewportSize({ width, height: 812 })
    await page.goto('/#indicators')
    await expectPage(page, 2)
    await expect(
      page.getByRole('heading', { name: /The details/ })
    ).toBeInViewport()

    await page.getByText('Interaction options').click()
    await page.getByLabel('Sync page to browser history').check()
    await page
      .locator('.page-nav')
      .getByText('Navigation', { exact: true })
      .click()
    await expectPage(page, 1)
    await expect(page).toHaveURL(/#navigation$/)

    await page.goBack()
    await expectPage(page, 2)
    await expect(page).toHaveURL(/#indicators$/)
    await expect(
      page.getByRole('heading', { name: /The details/ })
    ).toBeVisible()
  })
}

test('animates for the configured duration on a narrow viewport', async ({
  page
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page
    .locator('.page-nav')
    .getByText('Indicators', { exact: true })
    .click()
  await expectPage(page, 2)
  await page.waitForTimeout(1100)

  await page.getByText('Interaction options').click()
  await page.getByLabel('Transition duration').selectOption('600')
  await page
    .locator('.page-nav')
    .getByText('Navigation', { exact: true })
    .click()
  await page.waitForTimeout(150)
  const intermediateScrollY = await scrollY(page)
  expect(intermediateScrollY).toBeLessThan(2 * (await viewportHeight(page)))
  expect(intermediateScrollY).toBeGreaterThan(await viewportHeight(page))
  await expectPage(page, 1)
  await expect(page.locator('.code-card')).toContainText('scrollDuration={600}')
})

test('previews responsive flow and breakpoint layouts', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 812 })
  await page
    .locator('.page-nav')
    .getByText('Indicators', { exact: true })
    .click()
  await page.getByText('Interaction options').click()
  const layout = page.getByLabel('Responsive layout')
  const section = page.locator('#indicators')
  const code = page.locator('.code-card')
  const sectionHeight = () =>
    section.evaluate((element: HTMLElement) => element.style.height)

  await expect(layout).toHaveValue('fullpage')
  await expect.poll(sectionHeight).toBe('100vh')
  await expect(code).not.toContainText('responsiveMode=')

  await layout.selectOption('flow')
  await expect.poll(sectionHeight).toBe('auto')
  await expect(code).toContainText('responsiveMode="flow"')

  await layout.selectOption('breakpoint')
  await expect.poll(sectionHeight).toBe('100vh')
  await expect(code).toContainText('responsiveMode="breakpoint"')
  await page.setViewportSize({ width: 769, height: 812 })
  await expect.poll(sectionHeight).toBe('100vh')
  await page.setViewportSize({ width: 768, height: 812 })
  await expect.poll(sectionHeight).toBe('auto')
  await page.setViewportSize({ width: 390, height: 812 })
  await expect.poll(sectionHeight).toBe('auto')

  await layout.selectOption('fullpage')
  await expect.poll(sectionHeight).toBe('100vh')
  await expect(code).not.toContainText('responsiveMode=')

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async () => {} }
    })
  })
  await page.getByRole('button', { name: /Copy code/ }).click()
  await expect(page.getByRole('status')).toHaveText('Code copied!')
  await layout.selectOption('flow')
  await expect(page.getByRole('status')).toHaveText('')
})

test('mouse wheel scrolls one page at a time in both directions', async ({
  page
}) => {
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, 100)
  await expectPage(page, 1)
  await expect(
    page.getByRole('heading', { name: /Your pages/ })
  ).toBeInViewport()

  await page.waitForTimeout(1100)
  await page.mouse.wheel(0, -100)
  await expectPage(page, 0)
})

test('does not scroll past the first or last page', async ({ page }) => {
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, -100)
  await page.waitForTimeout(300)
  await expectPage(page, 0)

  await page.locator('.page-nav').getByText('Code', { exact: true }).click()
  await expectPage(page, 3)
  await page.waitForTimeout(1100)
  await page.mouse.wheel(0, 100)
  await page.waitForTimeout(300)
  await expectPage(page, 3)
})

test('updates navigation, indicators, and generated code together', async ({
  page
}) => {
  const nav = page.locator('.page-nav')
  await nav.getByText('Navigation', { exact: true }).click()
  await expectPage(page, 1)

  await page.getByLabel('Page 01').fill('Hello')
  await page.getByLabel('Button color').fill('#aa33bb')
  await page.getByLabel('Navigation background').selectOption('#ffffff')
  await expect(nav).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(nav.getByText('Hello', { exact: true })).toHaveCSS(
    'background-color',
    'rgb(170, 51, 187)'
  )

  await nav.getByText('Indicators', { exact: true }).click()
  await expectPage(page, 2)
  await page.getByLabel('Active color').fill('#ff0000')
  await page.getByLabel('Size').selectOption('14')
  await page.getByLabel('Shape').selectOption('0')
  await page.getByLabel('Indicator background').selectOption('#ffffff')
  const indicatorContainer = page.locator('.demo-indicator-container')
  await expect(indicatorContainer).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)'
  )
  const activeIndicator = page
    .locator('.demo > div > div')
    .nth(4)
    .locator('div')
    .nth(2)
  await expect(activeIndicator).toHaveCSS('background-color', 'rgb(255, 0, 0)')
  await expect(activeIndicator).toHaveCSS('width', '28px')
  await expect(activeIndicator).toHaveCSS('border-radius', '0px')

  await nav.getByText('Code', { exact: true }).click()
  await expectPage(page, 3)
  const code = page.locator('.code-card')
  await expect(code).toContainText('Hello')
  await expect(code).toContainText('#aa33bb')
  await expect(code).toContainText('pageNavContainerStyle')
  await expect(code).toContainText('#ffffff')
  await expect(code).toContainText('#ff0000')
  await expect(code).toContainText('28px')
  await expect(code).toContainText('pageIndicatorsContainerStyle')
  await expect(code).toContainText('#ffffff')

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          document.body.dataset.copiedCode = text
        }
      }
    })
  })
  await page.getByRole('button', { name: /Copy code/ }).click()
  await expect(page.getByRole('status')).toHaveText('Code copied!')
  await expect(page.locator('body')).toHaveAttribute(
    'data-copied-code',
    /Hello/
  )
  await nav.getByText('Navigation', { exact: true }).click()
  await page.getByLabel('Navigation background').selectOption('transparent')
  await expect(nav).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await nav.getByText('Code', { exact: true }).click()
  await expect(code).not.toContainText('pageNavContainerStyle')
  await nav.getByText('Indicators', { exact: true }).click()
  await page.getByLabel('Indicator background').selectOption('transparent')
  await expect(page.locator('.demo-indicator-container')).toHaveCount(0)
  await nav.getByText('Code', { exact: true }).click()
  await expect(code).not.toContainText('pageIndicatorsContainerStyle')
  await expect(page.getByRole('status')).toBeEmpty()
})

test('keeps the editor usable on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page
    .locator('.page-nav')
    .getByText('Navigation', { exact: true })
    .click()
  await expectPage(page, 1)
  await page.getByLabel('Page 01').fill('Mobile')
  await page.getByLabel('Navigation background').selectOption('#101e31')
  await expect(page.locator('.page-nav')).toHaveCSS(
    'background-color',
    'rgb(16, 30, 49)'
  )
  await expect(
    page.locator('.page-nav').getByText('Mobile', { exact: true })
  ).toBeVisible()
  await page.locator('.page-nav').getByText('Code', { exact: true }).click()
  await expect(page.locator('.code-card')).toContainText('#101e31')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375
  )
})

for (const width of [1280, 390]) {
  test(`previews interaction options at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 })
    const nav = page.locator('.page-nav')
    await nav.getByText('Navigation', { exact: true }).click()
    await page.getByLabel('Page 01').fill('   ')
    await nav.getByText('Indicators', { exact: true }).click()
    await page.getByText('Interaction options').click()
    await page.getByLabel('Accessible navigation', { exact: true }).check()
    await page.getByLabel('Keyboard navigation', { exact: true }).check()
    await page.getByLabel('Respect reduced motion', { exact: true }).check()
    await page.getByLabel('Automatic wheel and touch navigation').uncheck()

    await expect(nav.getByRole('button')).toHaveCount(3)
    await expect(
      page.getByRole('region', { name: 'Full page navigation' })
    ).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Go to page 3' })).toHaveCSS(
      'height',
      '24px'
    )
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(width)

    await nav.getByText('Code', { exact: true }).click()
    const code = page.locator('.code-card')
    for (const prop of [
      'accessibleNavigation',
      'keyboardNavigation',
      'respectReducedMotion',
      'automaticScrolling={false}'
    ]) {
      await expect(code).toContainText(prop)
    }
    await expect(code).toContainText('"title": ""')
    await expect(code).toContainText('"height": "24px"')
    await expect(
      page.getByText('This code also works with 0.3.x', {
        exact: false
      })
    ).toBeVisible()

    await page.waitForTimeout(1100)
    await page
      .getByRole('region', { name: 'Full page navigation' })
      .evaluate((element: HTMLElement) =>
        element.focus({ preventScroll: true })
      )
    await page.keyboard.press('PageUp')
    await expectPage(page, 2)
    await page.mouse.move(2, 100)
    await page.mouse.wheel(0, 130)
    await expect.poll(() => scrollY(page)).toBeGreaterThan(812 * 2)
    expect(await scrollY(page)).toBeLessThan(812 * 3)
  })
}

for (const width of [1280, 320]) {
  test(`hides and restores indicators at ${width}px without losing navigation`, async ({
    page
  }) => {
    await page.setViewportSize({ width, height: 812 })
    const nav = page.locator('.page-nav')
    await nav.getByText('Indicators', { exact: true }).click()
    await page.getByText('Interaction options').click()
    await page.getByLabel('Accessible navigation', { exact: true }).check()
    const visibility = page.getByLabel(
      'Show page indicators (showPageIndicators)'
    )
    const firstIndicator = page.getByRole('button', { name: 'Go to page 1' })
    await expect(firstIndicator).toBeVisible()
    await visibility.uncheck()
    await expect(firstIndicator).toHaveCount(0)

    await nav.getByRole('button', { name: 'Code' }).click()
    await expectPage(page, 3)
    await expect(page.locator('.code-card')).toContainText(
      'showPageIndicators={false}'
    )
    await nav.getByRole('button', { name: 'Indicators' }).click()
    await visibility.check()
    await expect(firstIndicator).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Go to page 3' })
    ).toHaveAttribute('aria-current', 'page')
    await nav.getByRole('button', { name: 'Code' }).click()
    await expect(page.locator('.code-card')).not.toContainText(
      'showPageIndicators'
    )
  })
}

test('handles empty titles and reports clipboard failures', async ({
  page
}) => {
  const nav = page.locator('.page-nav')
  await nav.getByText('Navigation', { exact: true }).click()
  await page.getByLabel('Page 01').fill('')
  await expect(nav.getByText('Home', { exact: true })).toHaveCount(0)
  await nav.getByText('Code', { exact: true }).click()

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error('Clipboard unavailable')
        }
      }
    })
  })
  await page.getByRole('button', { name: /Copy code/ }).click()
  await expect(page.getByRole('status')).toContainText('Unable to copy')
  await expect(page.locator('.code-card')).toContainText('Add this CSS')
})

test('documents the public API and navigates using an indicator', async ({
  page
}) => {
  const indicators = page.locator('.demo > div > div').nth(4).locator('div')
  await indicators.nth(3).click()
  await expectPage(page, 3)
  await expect(page.locator('.code-card')).toContainText(
    'sectionIds={sectionIds}'
  )
  await expect(
    page.getByText('This code also works with 0.3.x', {
      exact: false
    })
  ).toBeVisible()
  await page.getByText('Full API reference').click()
  const reference = page.locator('.api-details')
  for (const property of [
    'children',
    'pageNav',
    'pageNav[].title',
    'pageNav[].className / style',
    'pageNav[].id',
    'indicatorStyle',
    'indicatorStyleActive'
  ]) {
    await expect(
      reference.locator('dt').getByText(property, { exact: true })
    ).toBeVisible()
  }
  await expect(reference).toContainText('not this ID')
  for (const property of [
    'showPageNav',
    'pageIndicatorsContainerStyle',
    'responsiveMode',
    'responsiveBreakpoint',
    'pageIndex',
    'initialPageIndex',
    'onPageIndexChange',
    'onBeforePageChange',
    'onAfterPageChange',
    'onTransitionEnd',
    'scrollContainer',
    'horizontal',
    'onScrollProgress',
    'focusOnPageChange',
    'announcePageChanges',
    'getPageLabel',
    'wheelThreshold',
    'touchThreshold',
    'dynamicViewport',
    'useFullPage'
  ]) {
    await expect(
      reference.locator('code').getByText(property, { exact: true })
    ).toBeVisible()
  }
  await expect(
    reference.getByRole('link', { name: 'README API reference' })
  ).toHaveAttribute(
    'href',
    'https://github.com/ibrahim-ih/react-full-page-scroller/blob/develop/README.md#api'
  )
})

test('scroll lock keeps a rapid burst of wheel events to one page', async ({
  page
}) => {
  await page.mouse.move(640, 360)
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 100)
  await expectPage(page, 1)
  await page.waitForTimeout(300)
  await expectPage(page, 1)
})

test('never exposes a later page during a large or locked wheel scroll', async ({
  page
}) => {
  await page.evaluate(() => {
    document.documentElement.dataset.scrollPositions = ''
    window.addEventListener(
      'scroll',
      () => {
        document.documentElement.dataset.scrollPositions += `${window.scrollY},`
      },
      { capture: true }
    )
  })

  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, 2500)
  await expectPage(page, 1)
  await page.mouse.wheel(0, 2500)
  await page.waitForTimeout(300)

  const positions = await page.evaluate(() =>
    (document.documentElement.dataset.scrollPositions || '')
      .split(',')
      .filter(Boolean)
      .map(Number)
  )
  expect(positions.length).toBeGreaterThan(0)
  expect(Math.max(...positions)).toBeLessThanOrEqual(await viewportHeight(page))
  await expectPage(page, 1)
})

test('allows scrolling code without moving to another page', async ({
  page
}) => {
  await page.locator('.page-nav').getByText('Code', { exact: true }).click()
  await expectPage(page, 3)
  const code = page.locator('.code-card pre')
  await code.hover()
  await page.mouse.wheel(0, 300)
  await expect
    .poll(() => code.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0)
  await expectPage(page, 3)
})

test('never exposes an earlier page during an upward wheel scroll', async ({
  page
}) => {
  await page
    .locator('.page-nav')
    .getByText('Indicators', { exact: true })
    .click()
  await expectPage(page, 2)
  await page.waitForTimeout(1100)
  await page.evaluate(() => {
    document.documentElement.dataset.scrollPositions = ''
    window.addEventListener(
      'scroll',
      () => {
        document.documentElement.dataset.scrollPositions += `${window.scrollY},`
      },
      { capture: true }
    )
  })
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, -2500)
  await expectPage(page, 1)
  await page.mouse.wheel(0, -2500)
  await page.waitForTimeout(300)
  const positions = await page.evaluate(() =>
    (document.documentElement.dataset.scrollPositions || '')
      .split(',')
      .filter(Boolean)
      .map(Number)
  )
  expect(positions.length).toBeGreaterThan(0)
  expect(Math.min(...positions)).toBeGreaterThanOrEqual(
    await viewportHeight(page)
  )
})

test('reaches the next page when smooth scrolling is enabled', async ({
  page
}) => {
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = 'smooth'
  })
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, 100)
  await expectPage(page, 1)
})

test('touch swipes advance one page without exposing later pages', async ({
  page,
  browserName
}) => {
  test.skip(browserName !== 'chromium', 'Touch emulation uses Chromium CDP')
  const client = await page.context().newCDPSession(page)
  await client.send('Emulation.setTouchEmulationEnabled', {
    enabled: true,
    maxTouchPoints: 1
  })
  await page.evaluate(() => {
    document.documentElement.dataset.scrollPositions = ''
    window.addEventListener(
      'scroll',
      () => {
        document.documentElement.dataset.scrollPositions += `${window.scrollY},`
      },
      { capture: true }
    )
  })
  const swipe = async () => {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 640, y: 600 }]
    })
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: 640, y: 100 }]
    })
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: []
    })
  }
  await swipe()
  await expectPage(page, 1)
  await swipe()
  await page.waitForTimeout(300)
  const positions = await page.evaluate(() =>
    (document.documentElement.dataset.scrollPositions || '')
      .split(',')
      .filter(Boolean)
      .map(Number)
  )
  expect(positions.length).toBeGreaterThan(0)
  expect(Math.max(...positions)).toBeLessThanOrEqual(await viewportHeight(page))
  await expectPage(page, 1)
  await client.detach()
})

test('allows touch scrolling inside a page', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Touch emulation uses Chromium CDP')
  const client = await page.context().newCDPSession(page)
  await client.send('Emulation.setTouchEmulationEnabled', {
    enabled: true,
    maxTouchPoints: 1
  })
  await page.locator('.page-nav').getByText('Code', { exact: true }).click()
  await expectPage(page, 3)
  const code = page.locator('.code-card pre')
  const box = await code.boundingBox()
  expect(box).not.toBeNull()
  if (!box) throw new Error('Code panel has no bounding box')
  const x = box.x + box.width / 2
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y: box.y + box.height - 20 }]
  })
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x, y: box.y + 20 }]
  })
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: []
  })
  await expect
    .poll(() => code.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0)
  await expectPage(page, 3)
  await client.detach()
})

test('restores 0.3.x compatibility when new settings return to defaults', async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 812 })
  const nav = page.locator('.page-nav')
  await nav.getByText('Indicators', { exact: true }).click()
  await page.getByText('Interaction options').click()
  const wheel = page.getByLabel('Wheel threshold')
  const touch = page.getByLabel('Touch threshold')
  const dynamic = page.getByLabel('Dynamic viewport height')
  await wheel.selectOption('8')
  await touch.selectOption('0')
  await dynamic.check()
  const code = page.locator('.code-card')
  await expect(code).toContainText('touchThreshold={0}')
  await expect(
    page.getByText('This code requires version 0.4.0 or later.')
  ).toHaveCount(1)
  await dynamic.uncheck()
  await wheel.selectOption('0')
  await touch.selectOption('10')
  await nav.getByText('Code', { exact: true }).click()
  await expect(code).not.toContainText(
    /wheelThreshold|touchThreshold|dynamicViewport/
  )
  await expect(page.getByText(/This code also works with 0.3.x/)).toBeVisible()
})
