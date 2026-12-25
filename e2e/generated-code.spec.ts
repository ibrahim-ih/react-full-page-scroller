import { createRequire } from 'node:module'
import path from 'node:path'
import { runInNewContext } from 'node:vm'
import { expect, test } from '@playwright/test'
import ts from 'typescript'
import { build } from 'vite'

const exampleRequire = createRequire(
  path.resolve(__dirname, '../example/package.json')
)
const React: typeof import('react') = exampleRequire('react')
const { renderToString }: typeof import('react-dom/server') =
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
  return renderToString(React.createElement(module.exports.default))
}

async function bundleGeneratedCode(source: string): Promise<string> {
  const generated = ts.transpileModule(source, {
    fileName: 'generated.jsx',
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2020
    }
  }).outputText
  const result = await build({
    root: path.resolve(__dirname, '../example'),
    configFile: false,
    logLevel: 'silent',
    plugins: [
      {
        name: 'generated-example',
        resolveId(id) {
          if (id === 'virtual:entry' || id === 'virtual:generated') {
            return `\0${id}`
          }
        },
        load(id) {
          if (id === '\0virtual:generated') return generated
          if (id === '\0virtual:entry') {
            return `
              import React from 'react'
              import { hydrateRoot } from 'react-dom/client'
              import App from 'virtual:generated'
              hydrateRoot(document.getElementById('root'), React.createElement(App), {
                onRecoverableError(error) {
                  document.documentElement.dataset.hydrationError = String(error)
                }
              })
            `
          }
        }
      }
    ],
    build: {
      write: false,
      minify: false,
      rollupOptions: {
        input: 'virtual:entry',
        output: { format: 'iife' }
      }
    }
  })
  if (Array.isArray(result) || !('output' in result)) {
    throw new Error('Expected one generated example bundle')
  }
  const chunk = result.output.find((output) => output.type === 'chunk')
  if (!chunk) throw new Error('Generated example bundle is missing')
  return chunk.code
}

for (const variant of ['default', 'customized', 'hidden-indicators']) {
  test(`renders copied ${variant} code`, async ({ page }) => {
    const customized = variant !== 'default'
    const hiddenIndicators = variant === 'hidden-indicators'
    await page.setViewportSize({
      width: customized ? 320 : 1280,
      height: 812
    })
    await page.goto('/')
    const nav = page.locator('.page-nav')
    if (customized) {
      await nav.getByText('Navigation', { exact: true }).click()
      await page.getByLabel('Page 01').fill('Hello "React"')
      await page.getByLabel('Navigation background').selectOption('#ffffff')
      await nav.getByText('Indicators', { exact: true }).click()
      await page.getByText('Interaction options').click()
      await page.getByLabel('Accessible navigation', { exact: true }).check()
      await page.getByLabel('Indicator background').selectOption('#ffffff')
      if (hiddenIndicators) {
        await page
          .getByLabel('Show page indicators (showPageIndicators)')
          .uncheck()
        await expect(
          page.getByRole('button', { name: 'Go to page 1' })
        ).toHaveCount(0)
      }
      await page.getByLabel('Keyboard navigation', { exact: true }).check()
      await page.getByLabel('Respect reduced motion', { exact: true }).check()
      await page.getByLabel('Dynamic viewport height').check()
      await page.getByLabel('Wheel threshold').selectOption('8')
      await page.getByLabel('Touch threshold').selectOption('24')
      await page.getByLabel('Transition duration').selectOption('300')
      await page.getByLabel('Responsive layout').selectOption('breakpoint')
      await page.getByLabel('Automatic wheel and touch navigation').uncheck()
      await page.getByLabel('Sync page to browser history').check()
    }

    await nav.getByText('Code', { exact: true }).click()
    if (customized) {
      await expect(
        page.getByText('This code requires version 0.4.0 or later.')
      ).toBeVisible()
    }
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
        'pageNavContainerStyle={pageNavContainerStyle}',
        'keyboardNavigation',
        'respectReducedMotion',
        'syncHash',
        'dynamicViewport',
        'wheelThreshold={8}',
        'touchThreshold={24}',
        'scrollDuration={300}',
        'responsiveMode="breakpoint"',
        'automaticScrolling={false}',
        'pageIndicatorsContainerStyle={pageIndicatorsContainerStyle}',
        'pageIndicatorsContainerClassName={pageIndicatorsContainerClassName}'
      ]) {
        expect(source).toContain(prop)
      }
    } else {
      expect(source).not.toMatch(
        /wheelThreshold|touchThreshold|dynamicViewport/
      )
      expect(source).not.toContain('pageNavContainerStyle')
    }
    if (hiddenIndicators) {
      expect(source).toContain('showPageIndicators={false}')
    } else {
      expect(source).not.toContain('showPageIndicators')
    }

    const markup = renderGeneratedCode(source)
    const bundle = await bundleGeneratedCode(source)
    await page.route('**/generated-code-fixture', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><html><body><div id="root">${markup}</div></body></html>`
      })
    )
    await page.goto('/generated-code-fixture')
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
      await expect(page.locator('.page-nav')).toHaveCSS(
        'background-color',
        'rgb(255, 255, 255)'
      )
      await expect(
        page.getByRole('region', { name: 'Full page navigation' })
      ).toBeVisible()
      await expect(
        page.locator('.page-nav').getByRole('button', { name: 'Hello "React"' })
      ).toBeVisible()
      const firstIndicator = page.getByRole('button', { name: 'Go to page 1' })
      if (hiddenIndicators) {
        await expect(firstIndicator).toHaveCount(0)
      } else {
        await expect(firstIndicator).toHaveCSS('height', '24px')
      }
    } else {
      await expect(page.locator('.page-nav')).toContainText('Home')
    }

    const serverRenderedHome = await page.locator('#home').elementHandle()
    if (!serverRenderedHome) throw new Error('Server-rendered page is missing')
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await page.addScriptTag({ content: bundle })
    const target = page.locator('.page-nav .demo-nav-button').nth(1)
    const targetTop = await page
      .locator('#navigation')
      .evaluate(
        (element) => element.getBoundingClientRect().top + window.scrollY
      )
    await target.click()
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeCloseTo(targetTop, 0)
    if (customized) {
      await expect(target).toHaveAttribute('aria-current', 'page')
      await expect(page).toHaveURL(/#navigation$/)
    }
    if (hiddenIndicators) {
      await expect(
        page.getByRole('button', { name: 'Go to page 1' })
      ).toHaveCount(0)
    }
    expect(
      await serverRenderedHome.evaluate((element) => element.isConnected)
    ).toBe(true)
    await expect(page.locator('html')).not.toHaveAttribute(
      'data-hydration-error'
    )
    expect(errors).toEqual([])
  })
}

test('renders the hook example from the static documentation', async ({
  page
}) => {
  await page.goto('/docs.html')
  const snippet = page.locator('pre code').filter({ hasText: 'useFullPage' })
  const html = renderGeneratedCode(await snippet.innerText())
  expect(html).toContain('Next page')
  expect(html).toContain('Details')
})

test('renders the 0.5.0 panel snippet from the static documentation', async ({
  page
}) => {
  await page.goto('/docs.html#new-in-050')
  const snippet = page
    .locator('pre code')
    .filter({ hasText: 'onScrollProgress' })
  const html = renderGeneratedCode(await snippet.innerText())
  expect(html).toContain('Gallery progress')
  expect(html).toContain('Slide 3 of 3')
})
