const assert = require('assert')
const { execFileSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

const root = path.resolve(__dirname, '../..')
const archive = path.resolve(process.argv[2] || '')
const pkg = require(path.join(root, 'package.json'))
const lock = require(path.join(root, 'package-lock.json'))
const [reactVersion, reactDomVersion, reactTypesVersion, reactDomTypesVersion] =
  process.argv.slice(3)

function readmeSnippet(heading, language) {
  const marker = `${heading}\n`
  const start = readme.indexOf(marker)
  assert(start !== -1, `README section not found: ${heading}`)
  assert(
    readme.indexOf(marker, start + marker.length) === -1,
    `README section is ambiguous: ${heading}`
  )
  const nextHeading = readme.indexOf('\n##', start + marker.length)
  const section = readme.slice(
    start + marker.length,
    nextHeading === -1 ? undefined : nextHeading
  )
  const block = section.match(
    new RegExp(`\`\`\`${language}\\n([\\s\\S]*?)\\n\`\`\``)
  )
  assert(block, `README ${language} example not found in ${heading}`)
  return block[1]
}

if (!process.argv[2] || !fs.existsSync(archive)) {
  throw new Error('Pass the packed package archive as the first argument')
}

const entries = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' })
  .trim()
  .split(/\r?\n/)
const entrySet = new Set(entries)
const readme = execFileSync('tar', ['-xOzf', archive, 'package/README.md'], {
  encoding: 'utf8'
})

for (const field of ['main', 'module', 'types']) {
  assert(
    entrySet.has(`package/${pkg[field]}`),
    `Archive is missing ${field}: ${pkg[field]}`
  )
}

for (const condition of ['types', 'import', 'require']) {
  for (const entry of ['.', './controls']) {
    const target = pkg.exports?.[entry]?.[condition]
    assert(
      typeof target === 'string' &&
        target.startsWith('./') &&
        entrySet.has(`package/${target.slice(2)}`),
      `Archive is missing the package export for ${entry} (${condition})`
    )
  }
}

assert(
  entries.every(
    (entry) =>
      !entry.endsWith('.d.ts') || entry.startsWith('package/dist/types/')
  ),
  'Archive contains duplicate declaration output outside dist/types'
)
assert(
  !entries.some((entry) =>
    /(?:__tests__|setupTests|\.test|\.spec)\.?.*\.d\.ts$/.test(entry)
  ),
  'Archive contains test or setup declarations'
)

const consumer = fs.mkdtempSync(
  path.join(os.tmpdir(), 'react-full-page-scroller-consumer-')
)

try {
  fs.writeFileSync(
    path.join(consumer, 'package.json'),
    JSON.stringify({ private: true })
  )

  const packageVersion = (name) => lock.packages[`node_modules/${name}`].version
  execFileSync(
    'npm',
    [
      'install',
      '--prefix',
      consumer,
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
      archive,
      `react@${reactVersion || packageVersion('react')}`,
      `react-dom@${reactDomVersion || packageVersion('react-dom')}`,
      `@types/react@${reactTypesVersion || packageVersion('@types/react')}`,
      `@types/react-dom@${reactDomTypesVersion || packageVersion('@types/react-dom')}`,
      `jsdom@${packageVersion('jsdom')}`,
      `typescript@${packageVersion('typescript')}`
    ],
    { cwd: root, stdio: 'inherit' }
  )

  const cjsConsumer = path.join(consumer, 'consumer.cjs')
  fs.writeFileSync(
    cjsConsumer,
    `
    const assert = require('assert')
    const React = require('react')
    const library = require('react-full-page-scroller')
    const { NavigationControls } = require('react-full-page-scroller/controls')
    const { renderToString } = require('react-dom/server')
    const controls = React.createElement(NavigationControls, { nextLabel: 'Continue' })
    const markup = renderToString(React.createElement(library.FullPage,
      { navigationControls: controls }, React.createElement('div'), React.createElement('div')))
    assert(markup.includes('Continue') && markup.includes('Previous page'))
    function Consumer() {
      const { pageIndex, totalPages, isFirstPage, isLastPage } = library.useFullPage()
      assert.strictEqual(pageIndex, 0)
      assert.strictEqual(totalPages, 1)
      assert(isFirstPage && isLastPage)
      return React.createElement('div', null, 'Hydrated consumer')
    }
    const app = React.createElement(
      library.default,
      { preserveActivePage: true, automaticScrolling: false, preservePageChildren: true },
      React.createElement(Consumer)
    )
    assert.strictEqual(library.default, library.FullPage)
    assert(React.isValidElement(React.createElement(library.default)))
    assert.strictEqual(typeof window, 'undefined')
    const serverMarkup = renderToString(app)
    assert(serverMarkup.includes('Hydrated consumer'))

    const { JSDOM } = require('jsdom')
    const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost' })
    globalThis.window = dom.window
    globalThis.document = dom.window.document
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: dom.window.navigator
    })
    globalThis.IS_REACT_ACT_ENVIRONMENT = true

    const { hydrateRoot } = require('react-dom/client')
    const container = document.getElementById('root')
    container.innerHTML = serverMarkup
    const errors = []
    let root

    ;(async () => {
      await React.act(async () => {
        root = hydrateRoot(
          container,
          app,
          { onRecoverableError: (error) => errors.push(error) }
        )
      })
      assert.strictEqual(container.textContent, 'Hydrated consumer')
      assert.deepStrictEqual(errors, [])
      await React.act(async () => {
        root.unmount()
      })
      dom.window.close()
    })().catch((error) => {
      console.error(error)
      process.exitCode = 1
    })
  `
  )
  execFileSync(process.execPath, [cjsConsumer], {
    cwd: consumer,
    stdio: 'inherit'
  })

  const esmConsumer = path.join(consumer, 'consumer.mjs')
  fs.writeFileSync(
    esmConsumer,
    `
    import assert from 'node:assert/strict'
    import React from 'react'
    import FullPage, { FullPage as NamedFullPage, useFullPage } from '${pkg.name}'
    import { NavigationControls } from '${pkg.name}/controls'
    assert.strictEqual(typeof NavigationControls, 'function')
    assert.strictEqual(typeof useFullPage, 'function')
    assert.strictEqual(FullPage, NamedFullPage)
    assert(React.isValidElement(React.createElement(FullPage)))
  `
  )
  execFileSync(process.execPath, [esmConsumer], {
    cwd: consumer,
    stdio: 'inherit'
  })

  fs.writeFileSync(
    path.join(consumer, 'index.html'),
    '<!doctype html><html><body><script type="module" src="/consumer.js"></script></body></html>'
  )
  fs.writeFileSync(
    path.join(consumer, 'readme-quick-start.jsx'),
    `import React from 'react'\n${readmeSnippet('## Quick start', 'jsx')}\n`
  )
  fs.writeFileSync(
    path.join(consumer, 'consumer.js'),
    `
    import React from 'react'
    import FullPage, { FullPage as NamedFullPage } from '${pkg.name}'
    import { NavigationControls } from '${pkg.name}/controls'
    import QuickStart from './readme-quick-start.jsx'
    if (typeof NavigationControls !== 'function') throw new Error('Missing controls')
    if (FullPage !== NamedFullPage) {
      throw new Error('Vite resolved different default and named exports')
    }
    if (!React.isValidElement(React.createElement(FullPage))) {
      throw new Error('Vite resolved an invalid React component')
    }
    if (!React.isValidElement(React.createElement(QuickStart))) {
      throw new Error('README quick start did not export a React component')
    }
  `
  )
  execFileSync(
    process.execPath,
    [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'],
    { cwd: consumer, stdio: 'inherit' }
  )
  assert(
    fs.existsSync(path.join(consumer, 'dist', 'index.html')),
    'Vite did not produce the browser consumer build'
  )

  const typesConsumer = path.join(consumer, 'consumer.tsx')
  fs.writeFileSync(
    typesConsumer,
    `
    import React from 'react'
    import FullPage, { FullPage as NamedFullPage } from 'react-full-page-scroller'
    import type {
      FullPageHandle,
      FullPageNavigationHandle,
      FullPageProps,
      PageChangeEvent,
      PageIndexChangeHandler,
      PageNavItem
    } from 'react-full-page-scroller'

    import { NavigationControls } from 'react-full-page-scroller/controls'
    const pageNav: PageNavItem[] = [{ id: 1, title: 'Page one' }]
    const handle: FullPageHandle = { goToPage: (pageIndex) => pageIndex >= 0 }
    const legacyRef = React.createRef<FullPageHandle>()
    const ref = React.createRef<FullPageNavigationHandle>()
    if (ref.current) {
      const accepted: boolean[] = [
        ref.current.goToPage(0), ref.current.next(), ref.current.prev()
      ]
      const positions: number[] = [
        ref.current.getCurrentPage(), ref.current.getTotalPages()
      ]
      void accepted
      void positions
    }
    const onPageIndexChange: PageIndexChangeHandler = (pageIndex, event) => {
      void pageIndex
      void event
    }
    const changeEvent: PageChangeEvent = {
      previousIndex: 0,
      nextIndex: 1,
      trigger: 'imperative'
    }
    const props: FullPageProps = {
      horizontal: true,
      loop: true,
      navigationControls: <NavigationControls previousLabel="Back" nextLabel="Next" />,
      scrollContainer: true,
      pageNav,
      showPageNav: false,
      showPageIndicators: false,
      pageNavContainerClassName: 'custom-page-nav',
      pageNavContainerStyle: { position: 'fixed' },
      pageIndicatorsContainerClassName: 'custom-page-indicators',
      pageIndicatorsContainerStyle: { position: 'absolute' },
      scrollLockDuration: 0,
      wheelThreshold: 4,
      touchThreshold: 20,
      scrollDuration: 0,
      scrollEasing: (progress) => progress * progress,
      automaticScrolling: false,
      pageIndex: 0,
      onPageIndexChange,
      onBeforePageChange: () => false,
      onAfterPageChange: (event) => void event,
      onScrollProgress: (progress) => void progress.toFixed(2),
      onTransitionEnd: (event) => void event.nextIndex,
      preservePageChildren: true,
      preserveActivePage: true,
      keyboardNavigation: true,
      keyboardNavigationLabel: 'Sections',
      accessibleNavigation: true,
      focusOnPageChange: true,
      announcePageChanges: true,
      getPageLabel: (page, total) => page + ' / ' + total,
      getPageIndicatorLabel: (pageNumber) => \`Section \${pageNumber}\`,
      respectReducedMotion: true,
      dynamicViewport: true,
      realignOnResize: true
    }
    // @ts-expect-error Navigation IDs remain numeric in 0.x.
    const invalidNavItem: PageNavItem = { id: 'one', title: 'Page one' }
    const defaultExport: React.ReactElement | null = FullPage(props)
    const namedExport: React.ReactElement | null = NamedFullPage(props)
    const refExport: React.ReactElement | null = FullPage({
      ...props,
      ref
    })
    const legacyRefExport: React.ReactElement | null = FullPage({ ...props, ref: legacyRef })
    void legacyRefExport
    void handle
    void changeEvent
    void invalidNavItem
    void defaultExport
    void namedExport
    void refExport
  `
  )
  const imperativeExample = path.join(consumer, 'readme-imperative.tsx')
  fs.writeFileSync(
    imperativeExample,
    readmeSnippet('#### Controlled and imperative navigation', 'tsx')
  )
  const hookExample = path.join(consumer, 'readme-hook.tsx')
  fs.writeFileSync(
    hookExample,
    readmeSnippet('#### Navigation from child components', 'tsx')
  )
  const customNavigationExample = path.join(
    consumer,
    'readme-custom-navigation.tsx'
  )
  fs.writeFileSync(
    customNavigationExample,
    `import FullPage from 'react-full-page-scroller'\n${readmeSnippet(
      '#### Custom navigation controls',
      'tsx'
    )}\n`
  )
  execFileSync(
    path.join(consumer, 'node_modules', '.bin', 'tsc'),
    [
      '--strict',
      '--noEmit',
      '--target',
      'ES2017',
      '--jsx',
      'react',
      '--esModuleInterop',
      '--skipLibCheck',
      '--moduleResolution',
      'bundler',
      '--module',
      'esnext',
      typesConsumer,
      imperativeExample,
      hookExample,
      customNavigationExample
    ],
    { cwd: consumer, stdio: 'inherit' }
  )

  console.log(
    'Verified package consumers and README examples with Vite and TypeScript'
  )
} finally {
  fs.rmSync(consumer, { recursive: true, force: true })
}
