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
    throw new Error('Active page fixture server did not start')
  }

  fixtureUrl = `http://127.0.0.1:${address.port}/e2e/fixtures/active-page-identity.html`
})

test.afterAll(async () => {
  if (server) await server.close()
})

test('retains the viewport position when a middle active page is removed', async ({
  page
}) => {
  await page.goto(fixtureUrl)
  await page.getByRole('button', { name: 'Second', exact: true }).click()
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeCloseTo(720, 0)
  await page.getByRole('button', { name: 'Remove middle' }).click()
  await expect(page.getByRole('button', { name: 'Third' })).toHaveAttribute(
    'aria-current',
    'page'
  )
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeCloseTo(720, 0)
})

for (const { viewport, keyboard } of [
  { viewport: { width: 1280, height: 720 }, keyboard: false },
  { viewport: { width: 390, height: 844 }, keyboard: true }
]) {
  test(`retains and realigns a keyed page at ${viewport.width}px (keyboard: ${keyboard})`, async ({
    page
  }) => {
    await page.setViewportSize(viewport)
    await page.goto(`${fixtureUrl}${keyboard ? '?keyboard' : ''}`)
    await page.getByRole('button', { name: 'Second', exact: true }).click()
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeCloseTo(viewport.height, 0)

    await page.getByRole('button', { name: 'Reorder' }).click()
    await expect(
      page.getByRole('button', { name: 'Second', exact: true })
    ).toHaveAttribute('aria-current', 'page')
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeCloseTo(2 * viewport.height, 0)

    await page.getByRole('button', { name: 'Remove second' }).click()
    await expect(page.getByRole('button', { name: 'First' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeCloseTo(viewport.height, 0)
    await page.waitForTimeout(1100)
    await expect(page.getByRole('button', { name: 'First' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(await page.evaluate(() => window.scrollY)).toBeCloseTo(
      viewport.height,
      0
    )
  })
}

test('moves relative to the active keyed page after reordering', async ({
  page
}) => {
  await page.goto(fixtureUrl)
  const next = page.getByRole('button', { name: 'Next', exact: true })
  const prev = page.getByRole('button', { name: 'Previous', exact: true })
  const expectActive = async (name: string, index: number) => {
    await expect(
      page.getByRole('button', { name, exact: true })
    ).toHaveAttribute('aria-current', 'page')
    await expect
      .poll(() => page.evaluate(() => window.scrollY / window.innerHeight))
      .toBeCloseTo(index, 3)
  }
  await next.click()
  await expectActive('Second', 1)
  await page.getByRole('button', { name: 'Reorder' }).click()
  await expectActive('Second', 2)
  await next.click()
  await expectActive('Second', 2)
  await prev.click()
  await expectActive('First', 1)
})
