import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

for (const width of [390, 1280]) {
  test(
    '0.5.0 preview keeps panel navigation independent at ' + width + 'px',
    async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto('/')
      await page.getByRole('link', { name: 'Preview 0.5.0' }).click()
      await expect(page).toHaveURL(/\?example=panels$/)
      const vertical = page.getByRole('article', { name: 'Vertical' })
      const horizontal = page.getByRole('article', { name: 'Horizontal' })
      await expect(
        vertical.getByRole('button', { name: 'Previous' })
      ).toBeDisabled()
      await vertical.getByRole('button', { name: 'Next' }).click()
      await expect(
        vertical.getByRole('group', { name: 'Vertical page 2 of 3' })
      ).toBeFocused()
      await expect(vertical.getByRole('progressbar')).toHaveJSProperty(
        'value',
        0.5
      )
      await expect(horizontal.getByRole('progressbar')).toHaveJSProperty(
        'value',
        0
      )
      const region = horizontal.getByRole('region')
      await region.press('ArrowRight')
      await expect(region).toBeFocused()
      await expect(horizontal.getByRole('status')).toHaveText(
        'Horizontal page 2 of 3'
      )
      await expect(horizontal.getByRole('progressbar')).toHaveJSProperty(
        'value',
        0.5
      )
      await horizontal.getByRole('button', { name: 'Next' }).click()
      await expect(horizontal.getByRole('progressbar')).toHaveJSProperty(
        'value',
        1
      )
      await expect(
        horizontal.getByRole('button', { name: 'Next' })
      ).toBeDisabled()
      await expect(vertical.getByRole('progressbar')).toHaveJSProperty(
        'value',
        0.5
      )
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBeLessThanOrEqual(width)
      await page.getByRole('link', { name: 'API guide' }).click()
      await expect(page).toHaveURL(/docs\.html#preview$/)
      await page.getByRole('link', { name: 'Try the two-panel demo' }).click()
      await expect(
        page.getByRole('heading', { name: 'Vertical' })
      ).toBeVisible()
    }
  )
}

test('0.5.0 preview passes automated accessibility checks', async ({
  page
}) => {
  await page.goto('/?example=panels')
  await expect(page.getByRole('article')).toHaveCount(2)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})
