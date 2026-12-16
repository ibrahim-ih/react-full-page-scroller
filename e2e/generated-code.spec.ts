import { createRequire } from 'node:module'
import path from 'node:path'
import { runInNewContext } from 'node:vm'
import { expect, test } from '@playwright/test'
import ts from 'typescript'

const exampleRequire = createRequire(
  path.resolve(__dirname, '../example/package.json')
)
const React: typeof import('react') = exampleRequire('react')
const { renderToStaticMarkup }: typeof import('react-dom/server') =
  exampleRequire('react-dom/server')

function renderGeneratedCode(source: string): string {
  const result = ts.transpileModule(source, {
    fileName: 'generated.jsx',
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020
    },
    reportDiagnostics: true
  })
  expect(result.diagnostics).toEqual([])

  const module: { exports: { default?: React.ComponentType } } = {
    exports: {}
  }
  runInNewContext(result.outputText, {
    module,
    exports: module.exports,
    require: exampleRequire
  })
  expect(module.exports.default).toBeDefined()
  if (!module.exports.default) throw new Error('Generated App is missing')
  return renderToStaticMarkup(React.createElement(module.exports.default))
}

for (const customized of [false, true]) {
  test(`renders copied ${customized ? 'customized' : 'default'} code`, async ({
    page
  }) => {
    await page.setViewportSize({
      width: customized ? 320 : 1280,
      height: 812
    })
    await page.goto('/')
    const nav = page.locator('.page-nav')
    if (customized) {
      await nav.getByText('Navigation', { exact: true }).click()
      await page.getByLabel('Page 01').fill('Hello "React"')
      await nav.getByText('Indicators', { exact: true }).click()
      await page.getByText('Interaction options (unreleased)').click()
      await page.getByLabel('Accessible navigation', { exact: true }).check()
      await page.getByLabel('Keyboard navigation', { exact: true }).check()
      await page.getByLabel('Respect reduced motion', { exact: true }).check()
      await page.getByLabel('Transition duration').selectOption('300')
      await page.getByLabel('Responsive layout').selectOption('breakpoint')
      await page.getByLabel('Automatic wheel and touch navigation').uncheck()
      await page.getByLabel('Sync page to browser history').check()
    }

    await nav.getByText('Code', { exact: true }).click()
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
    const source = await page.locator('body').getAttribute('data-copied-code')
    if (!source) throw new Error('The demo did not copy generated code')
    if (customized) {
      for (const prop of [
        'accessibleNavigation',
        'keyboardNavigation',
        'respectReducedMotion',
        'syncHash',
        'scrollDuration={300}',
        'responsiveMode="breakpoint"',
        'automaticScrolling={false}'
      ]) {
        expect(source).toContain(prop)
      }
    }

    const markup = renderGeneratedCode(source)
    await page.setContent(markup)
    const stylesheet = source.match(
      /\/\* Add this CSS to your stylesheet:\n([\s\S]*?)\n\*\//
    )
    if (!stylesheet) throw new Error('Generated stylesheet is missing')
    await page.addStyleTag({
      content: `${stylesheet[1]}\n#home, #navigation, #indicators, #code { background: #182b42; }`
    })
    await expect(page.locator('#home')).toContainText('Page 1')
    await expect(page.locator('#code')).toContainText('Page 4')
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth
      )
    ).toBe(true)
    const buttons = page.locator('.page-nav .demo-nav-button')
    await expect(buttons).toHaveCount(4)
    for (const button of await buttons.all()) {
      await expect(button).toBeVisible()
      const box = await button.boundingBox()
      if (!box) throw new Error('Generated navigation is not visible')
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(customized ? 320 : 1280)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.y + box.height).toBeLessThanOrEqual(812)
      expect(
        await button.evaluate((element) => {
          const box = element.getBoundingClientRect()
          return element.contains(
            document.elementFromPoint(
              box.x + box.width / 2,
              box.y + box.height / 2
            )
          )
        })
      ).toBe(true)
    }
    if (customized) {
      await expect(
        page.getByRole('region', { name: 'Full page navigation' })
      ).toBeVisible()
      await expect(
        page.locator('.page-nav').getByRole('button', { name: 'Hello "React"' })
      ).toBeVisible()
      await expect(
        page.getByRole('button', { name: 'Go to page 1' })
      ).toHaveCSS('height', '24px')
    } else {
      await expect(page.locator('.page-nav')).toContainText('Home')
    }
  })
}
