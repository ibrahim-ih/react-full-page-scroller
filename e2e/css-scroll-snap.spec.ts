import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test, expect, Page } from '@playwright/test'

const experimentUrl = pathToFileURL(
  resolve(process.cwd(), 'docs/experiments/css-scroll-snap/index.html')
).href

const activeSection = async (page: Page): Promise<string> => {
  const status = await page.locator('#status').textContent()
  return status?.match(/Nearest section: ([a-z]+)/)?.[1] ?? ''
}

const scrollTop = (page: Page, selector = 'main'): Promise<number> =>
  page.locator(selector).evaluate((element) => element.scrollTop)

test('records snap behavior', async ({ page, browserName }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(experimentUrl)

  const supportsSnap = await page
    .locator('main')
    .evaluate(
      () =>
        CSS.supports('scroll-snap-type', 'y mandatory') &&
        CSS.supports('scroll-snap-stop', 'always')
    )
  expect(supportsSnap).toBe(true)
  await page.getByLabel('Snap mode').selectOption('proximity')
  const proximitySnap = await page
    .locator('main')
    .evaluate((element) => getComputedStyle(element).scrollSnapType)
  await page.getByLabel('Snap mode').selectOption('mandatory')

  await page.mouse.move(640, 400)
  await page.mouse.wheel(0, 1800)
  await expect.poll(() => activeSection(page)).not.toBe('intro')
  // The nearest section can change while WebKit is still snapping.
  // Wait for a stable offset before following the next anchor.
  let previousOffset = await scrollTop(page)
  let stableSamples = 0
  await expect
    .poll(
      async () => {
        const offset = await scrollTop(page)
        stableSamples = offset === previousOffset ? stableSamples + 1 : 0
        previousOffset = offset
        return stableSamples
      },
      { intervals: [100] }
    )
    .toBeGreaterThanOrEqual(2)
  const largeWheelSection = await activeSection(page)

  await page.getByRole('link', { name: 'Nested scroll' }).click()
  await expect.poll(() => activeSection(page)).toBe('nested')
  const nested = page.locator('.nested')
  const nestedBox = await nested.boundingBox()
  if (!nestedBox) throw new Error('Nested scroll area is not visible')

  await page.mouse.move(
    nestedBox.x + nestedBox.width / 2,
    nestedBox.y + nestedBox.height / 2
  )
  await page.mouse.wheel(0, 160)
  await expect.poll(() => scrollTop(page, '.nested')).toBeGreaterThan(0)

  await nested.evaluate((element) => {
    element.scrollTop = element.scrollHeight
  })
  const outerBeforeAuto = await scrollTop(page)
  await page.mouse.move(
    nestedBox.x + nestedBox.width / 2,
    nestedBox.y + nestedBox.height / 2
  )
  await page.mouse.wheel(0, 1200)
  await page.waitForTimeout(500)
  const outerAfterAuto = await scrollTop(page)

  await page.getByRole('link', { name: 'Nested scroll' }).click()
  await expect.poll(() => activeSection(page)).toBe('nested')
  await page.getByLabel('Nested overscroll').selectOption('contain')
  await nested.evaluate((element) => {
    element.scrollTop = element.scrollHeight
  })
  const outerBeforeContain = await scrollTop(page)
  await page.mouse.move(
    nestedBox.x + nestedBox.width / 2,
    nestedBox.y + nestedBox.height / 2
  )
  await page.mouse.wheel(0, 1200)
  await page.waitForTimeout(500)
  const outerAfterContain = await scrollTop(page)

  await page.getByRole('link', { name: 'Tall page' }).click()
  await expect.poll(() => activeSection(page)).toBe('tall')
  const tallStart = await scrollTop(page)
  await page.mouse.move(640, 400)
  await page.mouse.wheel(0, 300)
  await page.waitForTimeout(400)
  const tallAfterWheel = {
    section: await activeSection(page),
    scrollTop: await scrollTop(page)
  }

  await page.getByRole('link', { name: 'Last page' }).click()
  await expect(page).toHaveURL(/#last$/)
  await expect.poll(() => activeSection(page)).toBe('last')
  await page.goBack()
  await page.waitForTimeout(400)
  const historyBack = {
    hash: new URL(page.url()).hash,
    section: await activeSection(page)
  }
  await page.goForward()
  await page.waitForTimeout(400)
  const historyForward = {
    hash: new URL(page.url()).hash,
    section: await activeSection(page)
  }

  await page.goto(`${experimentUrl}#intro`)
  await page.locator('main').focus()
  await page.keyboard.press('PageDown')
  await expect.poll(() => activeSection(page)).not.toBe('intro')
  const keyboardSection = await activeSection(page)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  const reducedMotionBehavior = await page
    .locator('main')
    .evaluate((element) => getComputedStyle(element).scrollBehavior)
  await page.setViewportSize({ width: 390, height: 844 })
  const mobileViewportHeight = await page
    .locator('main')
    .evaluate((element) => element.clientHeight)

  await testInfo.attach('css-scroll-snap-observations.json', {
    body: JSON.stringify(
      {
        browserName,
        proximitySnap,
        largeWheelSection,
        outerBeforeAuto,
        outerAfterAuto,
        outerBeforeContain,
        outerAfterContain,
        tallStart,
        tallAfterWheel,
        historyBack,
        historyForward,
        keyboardSection,
        reducedMotionBehavior,
        mobileViewportHeight
      },
      null,
      2
    ),
    contentType: 'application/json'
  })

  expect(reducedMotionBehavior).toBe('auto')
  expect(mobileViewportHeight).toBe(844)
})
