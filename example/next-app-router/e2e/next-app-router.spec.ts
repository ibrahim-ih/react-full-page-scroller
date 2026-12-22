import { expect, test } from '@playwright/test'

test('server-renders content, hydrates and navigates between pages', async ({
  page
}) => {
  const browserErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text())
  })
  page.on('pageerror', (error) => browserErrors.push(error.message))
  page.on('response', (response) => {
    if (response.status() >= 400) {
      browserErrors.push(`${response.status()} ${response.url()}`)
    }
  })

  const response = await page.goto('/')
  expect(response?.status()).toBe(200)
  expect(await response?.text()).toContain(
    '<h1>Server-rendered App Router content</h1>'
  )

  const introduction = page.getByRole('button', { name: 'Introduction' })
  const details = page.getByRole('button', { name: 'Details' })
  await expect(
    page.getByRole('heading', { name: 'Server-rendered App Router content' })
  ).toBeVisible()
  await expect(introduction).toHaveAttribute('aria-current', 'page')

  await expect(page.getByRole('region', { name: 'Sections' })).toHaveCSS(
    '--rfps-viewport-height',
    '100dvh'
  )
  await details.click()
  await expect(details).toHaveAttribute('aria-current', 'page')
  await expect(
    page.getByRole('heading', { name: 'Details page' })
  ).toBeVisible()
  expect(browserErrors).toEqual([])
})
