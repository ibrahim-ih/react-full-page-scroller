import { test, expect, Page } from '@playwright/test'

type PerformanceMeasurements = {
  pendingInput: { kind: 'wheel' | 'touch'; startedAt: number } | null
  pageScrollResponseMs: number[]
  nestedScrollResponseMs: number[]
  touchScrollResponseMs: number[]
}

type PerformanceWindow = Window & {
  __performanceMeasurements?: PerformanceMeasurements
}

type LayoutTraceEvent = {
  name: string
  dur?: number
}

type LayoutWork = {
  eventCount: number
  durationMs: number
}

test.use({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1
})

const scrollY = (page: Page): Promise<number> =>
  page.evaluate(() => Math.round(window.scrollY))

async function expectPage(page: Page, index: number): Promise<void> {
  const height = await page.evaluate(() => window.innerHeight)
  await expect.poll(() => scrollY(page)).toBe(index * height)
}

const summarize = (samples: number[]) => {
  const sorted = [...samples].sort((first, second) => first - second)
  if (sorted.length === 0) {
    return { samples, medianMs: null, p95Ms: null }
  }

  const middle = Math.floor(sorted.length / 2)
  const medianMs =
    sorted.length % 2 === 0
      ? (sorted[middle - 1] + sorted[middle]) / 2
      : sorted[middle]

  return {
    samples,
    medianMs,
    p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1]
  }
}

async function profileLayoutWork(
  page: Page,
  action: () => Promise<void>
): Promise<{
  layout: LayoutWork
  styleRecalculation: LayoutWork
}> {
  const client = await page.context().newCDPSession(page)
  const events: LayoutTraceEvent[] = []
  const collectEvents = ({ value }: { value: LayoutTraceEvent[] }) => {
    events.push(...value)
  }
  client.on('Tracing.dataCollected', collectEvents)

  try {
    await client.send('Tracing.start', {
      categories: 'devtools.timeline',
      transferMode: 'ReportEvents'
    })
    try {
      await action()
    } finally {
      const tracingComplete = new Promise<void>((resolve) => {
        client.once('Tracing.tracingComplete', () => resolve())
      })
      await client.send('Tracing.end')
      await tracingComplete
    }
  } finally {
    client.off('Tracing.dataCollected', collectEvents)
    await client.detach()
  }

  const summarizeEvents = (names: string[]): LayoutWork => {
    const relevantEvents = events.filter((event) => names.includes(event.name))
    const durationUs = relevantEvents.reduce(
      (total, event) => total + (event.dur ?? 0),
      0
    )
    return {
      eventCount: relevantEvents.length,
      durationMs: Number((durationUs / 1000).toFixed(3))
    }
  }

  return {
    layout: summarizeEvents(['Layout']),
    styleRecalculation: summarizeEvents([
      'UpdateLayoutTree',
      'RecalculateStyles'
    ])
  }
}

test('records a reproducible page-scrolling performance baseline', async ({
  page,
  browser,
  browserName
}, testInfo) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => {
    const measurements: PerformanceMeasurements = {
      pendingInput: null,
      pageScrollResponseMs: [],
      nestedScrollResponseMs: [],
      touchScrollResponseMs: []
    }

    ;(window as PerformanceWindow).__performanceMeasurements = measurements

    const recordScroll = (event: Event) => {
      const input = measurements.pendingInput
      if (!input) return

      const duration = performance.now() - input.startedAt
      if (input.kind === 'touch') {
        measurements.touchScrollResponseMs.push(duration)
      } else if (
        event.target === document ||
        event.target === document.documentElement ||
        event.target === document.body
      ) {
        measurements.pageScrollResponseMs.push(duration)
      } else {
        measurements.nestedScrollResponseMs.push(duration)
      }
      measurements.pendingInput = null
    }

    window.addEventListener(
      'wheel',
      (event) => {
        if (event.isTrusted) {
          measurements.pendingInput = {
            kind: 'wheel',
            startedAt: performance.now()
          }
        }
      },
      { capture: true, passive: true }
    )
    window.addEventListener(
      'touchstart',
      (event) => {
        if (event.isTrusted) {
          measurements.pendingInput = {
            kind: 'touch',
            startedAt: performance.now()
          }
        }
      },
      { capture: true, passive: true }
    )
    window.addEventListener('scroll', recordScroll, true)
  })

  await page.goto('/')
  const navigationTiming = await page.evaluate(() => {
    const entry = performance.getEntriesByType('navigation')[0] as
      PerformanceNavigationTiming | undefined
    if (!entry) throw new Error('Navigation timing is unavailable')

    return {
      domContentLoadedMs: entry.domContentLoadedEventEnd - entry.startTime,
      loadEventMs: entry.loadEventEnd - entry.startTime,
      firstContentfulPaintMs:
        performance.getEntriesByName('first-contentful-paint')[0]?.startTime ??
        null
    }
  })
  const userAgent = await page.evaluate(() => navigator.userAgent)
  const deviceScaleFactor = await page.evaluate(() => window.devicePixelRatio)
  const browserVersion = browser.version()
  const viewport = page.viewportSize()
  if (!viewport) throw new Error('Performance viewport is unavailable')

  const wheelTransitions = [
    { deltaY: 100, pageIndex: 1 },
    { deltaY: 100, pageIndex: 2 },
    { deltaY: 100, pageIndex: 3 },
    { deltaY: -100, pageIndex: 2 },
    { deltaY: -100, pageIndex: 1 },
    { deltaY: -100, pageIndex: 0 }
  ]
  await page.mouse.move(640, 360)
  const wheelCycles = 3
  for (let cycle = 0; cycle < wheelCycles; cycle++) {
    for (const { deltaY, pageIndex } of wheelTransitions) {
      await page.mouse.wheel(0, deltaY)
      await expectPage(page, pageIndex)
      await page.waitForTimeout(1100)
    }
  }

  await page
    .locator('.page-nav')
    .getByText('Navigation', { exact: true })
    .click()
  await expectPage(page, 1)
  await page.waitForTimeout(1100)
  const longPage = page.locator('.demo-page.page-navigation')
  await longPage.evaluate((element) => {
    const content = document.createElement('div')
    content.dataset.performanceLongContent = 'true'
    for (let index = 0; index < 300; index++) {
      const paragraph = document.createElement('p')
      paragraph.textContent = `Performance fixture paragraph ${index}`
      content.appendChild(paragraph)
    }
    element.appendChild(content)
    element.scrollTop = 0
  })
  const longPageDimensions = await longPage.evaluate((element) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight
  }))
  expect(longPageDimensions.scrollHeight).toBeGreaterThan(
    longPageDimensions.clientHeight * 4
  )

  await page.mouse.move(640, 360)
  for (let sample = 0; sample < 3; sample++) {
    const previousScrollTop = await longPage.evaluate(
      (element) => element.scrollTop
    )
    await page.mouse.wheel(0, 600)
    await expect
      .poll(() => longPage.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(previousScrollTop)
    await expect
      .poll(() =>
        page.evaluate(() => {
          const value = (window as PerformanceWindow).__performanceMeasurements
          if (!value) {
            throw new Error('Performance measurements are unavailable')
          }
          return value.nestedScrollResponseMs.length
        })
      )
      .toBe(sample + 1)
    await expectPage(page, 1)
  }
  const longPageScrollTop = await longPage.evaluate(
    (element) => element.scrollTop
  )

  let touchScrollResponseMs: number[] = []
  if (browserName === 'chromium') {
    await page.locator('.page-nav').getByText('Home', { exact: true }).click()
    await expectPage(page, 0)
    await page.waitForTimeout(1100)

    const client = await page.context().newCDPSession(page)
    try {
      await client.send('Emulation.setTouchEmulationEnabled', {
        enabled: true,
        maxTouchPoints: 1
      })
      for (let sample = 0; sample < 3; sample++) {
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
        await expectPage(page, 1)
        await expect
          .poll(() =>
            page.evaluate(() => {
              const value = (window as PerformanceWindow)
                .__performanceMeasurements
              if (!value) {
                throw new Error('Performance measurements are unavailable')
              }
              return value.touchScrollResponseMs.length
            })
          )
          .toBe(sample + 1)
        await page.waitForTimeout(1100)

        if (sample < 2) {
          await page
            .locator('.page-nav')
            .getByText('Home', { exact: true })
            .click()
          await expectPage(page, 0)
          await page.waitForTimeout(1100)
        }
      }
      touchScrollResponseMs = await page.evaluate(() => {
        const value = (window as PerformanceWindow).__performanceMeasurements
        if (!value) throw new Error('Performance measurements are unavailable')
        return value.touchScrollResponseMs
      })
      expect(touchScrollResponseMs).toHaveLength(3)
    } finally {
      await client.detach()
    }
  }

  const measurements = await page.evaluate(() => {
    const value = (window as PerformanceWindow).__performanceMeasurements
    if (!value) throw new Error('Performance measurements are unavailable')
    return value
  })
  expect(measurements.pageScrollResponseMs.length).toBe(
    wheelTransitions.length * wheelCycles
  )
  expect(measurements.nestedScrollResponseMs.length).toBe(3)

  const observations = {
    browserName,
    browserVersion,
    nodeVersion: process.version,
    hostPlatform: process.platform,
    userAgent,
    deviceScaleFactor,
    viewport,
    navigationTiming,
    pageWheelResponse: summarize(measurements.pageScrollResponseMs),
    nestedLongPageWheelResponse: summarize(measurements.nestedScrollResponseMs),
    touchResponse: summarize(touchScrollResponseMs),
    longPage: {
      ...longPageDimensions,
      scrollTopAfterWheel: longPageScrollTop
    }
  }
  const body = JSON.stringify(observations, null, 2)
  console.log(`PERFORMANCE_OBSERVATION ${JSON.stringify(observations)}`)
  await testInfo.attach('page-scroller-performance.json', {
    body,
    contentType: 'application/json'
  })
})

test('profiles layout work for page and nested scrolling in Chromium', async ({
  page,
  browser,
  browserName
}, testInfo) => {
  test.skip(browserName !== 'chromium', 'Chrome tracing requires the CDP')
  test.setTimeout(60_000)

  await page.goto('/')
  await page.mouse.move(640, 360)
  const pageWheelLayout = await profileLayoutWork(page, async () => {
    const transitions = [
      { deltaY: 100, pageIndex: 1 },
      { deltaY: 100, pageIndex: 2 },
      { deltaY: 100, pageIndex: 3 },
      { deltaY: -100, pageIndex: 2 },
      { deltaY: -100, pageIndex: 1 },
      { deltaY: -100, pageIndex: 0 }
    ]

    for (const { deltaY, pageIndex } of transitions) {
      await page.mouse.wheel(0, deltaY)
      await expectPage(page, pageIndex)
      await page.waitForTimeout(1100)
    }
  })

  await page
    .locator('.page-nav')
    .getByText('Navigation', { exact: true })
    .click()
  await expectPage(page, 1)
  await page.waitForTimeout(1100)

  const longPage = page.locator('.demo-page.page-navigation')
  await longPage.evaluate((element) => {
    const content = document.createElement('div')
    content.dataset.performanceLongContent = 'true'
    for (let index = 0; index < 300; index++) {
      const paragraph = document.createElement('p')
      paragraph.textContent = `Performance fixture paragraph ${index}`
      content.appendChild(paragraph)
    }
    element.appendChild(content)
    element.scrollTop = 0
  })

  await page.mouse.move(640, 360)
  const longPageLayout = await profileLayoutWork(page, async () => {
    for (let sample = 0; sample < 3; sample++) {
      const previousScrollTop = await longPage.evaluate(
        (element) => element.scrollTop
      )
      await page.mouse.wheel(0, 600)
      await expect
        .poll(() => longPage.evaluate((element) => element.scrollTop))
        .toBeGreaterThan(previousScrollTop)
      await expectPage(page, 1)
    }
  })

  const viewport = page.viewportSize()
  if (!viewport) throw new Error('Performance viewport is unavailable')

  const profile = {
    browserName,
    browserVersion: browser.version(),
    nodeVersion: process.version,
    hostPlatform: process.platform,
    deviceScaleFactor: await page.evaluate(() => window.devicePixelRatio),
    viewport,
    pageWheelLayout,
    nestedLongPageLayout: longPageLayout
  }
  const body = JSON.stringify(profile, null, 2)
  console.log(`LAYOUT_PROFILE ${JSON.stringify(profile)}`)
  await testInfo.attach('page-scroller-layout-profile.json', {
    body,
    contentType: 'application/json'
  })
})
