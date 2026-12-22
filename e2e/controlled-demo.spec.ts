import { expect, test } from '@playwright/test'

for (const width of [1280, 390]) {
  test(`demonstrates controlled state at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 })
    await page.goto('/')
    await page.locator('.page-nav').getByText('Code', { exact: true }).click()
    await page
      .getByRole('link', { name: /Try the controlled state example/ })
      .click()

    await expect(
      page.getByText('CONTROLLED STATE', { exact: true })
    ).toBeVisible()
    await expect(page.getByRole('status')).toHaveText(
      /Page 1 of 3 · Last trigger: none/
    )
    const navigation = page.getByRole('navigation', {
      name: 'Controlled example navigation'
    })
    await navigation.getByRole('button', { name: 'How it works' }).click()
    await expect(page.getByRole('status')).toHaveText(
      /Page 2 of 3 · Last trigger: controlled/
    )
    await expect(page.getByRole('status')).toContainText('Last completed: 2')
    await expect
      .poll(() => page.evaluate(() => Math.round(window.scrollY)))
      .toBe(812)
    await expect(
      navigation.getByRole('button', { name: 'How it works' })
    ).toHaveAttribute('aria-current', 'page')
    await expect(
      page.getByRole('heading', { name: 'One source of truth.' })
    ).toBeVisible()
    await page.getByRole('button', { name: 'Count: 0' }).click()
    await expect(page.getByRole('button', { name: 'Count: 1' })).toBeVisible()

    await page.waitForTimeout(1100)
    await page.mouse.move(width / 2, 200)
    const blocked = await page
      .getByRole('heading', { name: 'One source of truth.' })
      .evaluate(
        (heading) =>
          !heading.dispatchEvent(
            new WheelEvent('wheel', {
              bubbles: true,
              cancelable: true,
              deltaY: 7
            })
          )
      )
    expect(blocked).toBe(true)
    await expect(page.getByRole('status')).toContainText('Page 2 of 3')
    await page.mouse.wheel(0, 100)
    await expect(page.getByRole('status')).toHaveText(
      /Page 3 of 3 · Last trigger: wheel/
    )
    await expect
      .poll(() => page.evaluate(() => Math.round(window.scrollY)))
      .toBe(1624)
    await expect(
      navigation.getByRole('button', { name: 'Next steps' })
    ).toHaveAttribute('aria-current', 'page')
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth
      )
    ).toBe(true)

    await page.waitForTimeout(1100)
    await page.getByRole('region', { name: 'Controlled example pages' }).focus()
    await page.keyboard.press('ArrowUp')
    await expect(page.getByRole('status')).toHaveText(
      /Page 2 of 3 · Last trigger: keyboard/
    )
    await expect
      .poll(() => page.evaluate(() => Math.round(window.scrollY)))
      .toBe(812)
    await expect(
      page.getByRole('button', { name: 'Count: 1' })
    ).toBeInViewport()

    const controls = page.getByRole('navigation', { name: 'Page controls' })
    await controls.getByRole('button', { name: 'Next page' }).click()
    await expect(page.getByRole('status')).toHaveText(
      'Page 3 of 3 · Last trigger: imperative · Last completed: 3'
    )
    await navigation.getByRole('button', { name: 'How it works' }).click()
    await expect(page.getByRole('status')).toHaveText(
      'Page 2 of 3 · Last trigger: controlled · Last completed: 2'
    )
    await expect(
      page.getByRole('button', { name: 'Count: 1' })
    ).toBeInViewport()
    await controls.getByRole('button', { name: 'Previous page' }).click()
    await expect(page.getByRole('status')).toHaveText(
      'Page 1 of 3 · Last trigger: imperative · Last completed: 1'
    )
    await page.getByRole('link', { name: 'Back to the main demo' }).click()
    await expect(page.getByText(/React Full Page Scroller/)).toBeVisible()
  })
}
