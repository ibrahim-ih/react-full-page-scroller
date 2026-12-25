import React, { useEffect, useState } from 'react'
import { FullPage, type ResponsiveMode } from 'react-full-page-scroller'
import { dark } from 'react-syntax-highlighter/dist/cjs/styles/prism'
import { PrismLight as SyntaxHighlighter } from 'react-syntax-highlighter'
import javascript from 'react-syntax-highlighter/dist/esm/languages/prism/javascript'

SyntaxHighlighter.registerLanguage('javascript', javascript)

const initialTitles = ['Home', 'Navigation', 'Indicators', 'Code']
const sectionIds = ['home', 'navigation', 'indicators', 'code']

const App = (): React.ReactElement => {
  const [titles, setTitles] = useState(initialTitles)
  const [navColor, setNavColor] = useState('#263c5a')
  const [navBackground, setNavBackground] = useState('transparent')
  const [indicatorColor, setIndicatorColor] = useState('#7186a4')
  const [activeColor, setActiveColor] = useState('#d4ff70')
  const [indicatorSize, setIndicatorSize] = useState('10')
  const [indicatorShape, setIndicatorShape] = useState('50%')
  const [showPageIndicators, setShowPageIndicators] = useState(true)
  const [indicatorBackground, setIndicatorBackground] = useState('transparent')
  const [accessibleNavigation, setAccessibleNavigation] = useState(false)
  const [keyboardNavigation, setKeyboardNavigation] = useState(false)
  const [respectReducedMotion, setRespectReducedMotion] = useState(false)
  const [automaticScrolling, setAutomaticScrolling] = useState(true)
  const [responsiveMode, setResponsiveMode] =
    useState<ResponsiveMode>('fullpage')
  const [syncHash, setSyncHash] = useState(false)
  const [scrollDuration, setScrollDuration] = useState('default')
  const [dynamicViewport, setDynamicViewport] = useState(false)
  const [wheelThreshold, setWheelThreshold] = useState(0)
  const [touchThreshold, setTouchThreshold] = useState(10)
  const usesNewOptions =
    dynamicViewport || wheelThreshold !== 0 || touchThreshold !== 10
  const [copyStatus, setCopyStatus] = useState('')

  const nav = titles.map((title, index) => ({
    id: index + 1,
    title: accessibleNavigation && !title.trim() ? '' : title,
    className: 'demo-nav-button',
    style: { backgroundColor: navColor }
  }))
  const pageNavContainerStyle: React.CSSProperties | undefined =
    navBackground === 'transparent'
      ? undefined
      : { backgroundColor: navBackground, padding: '4px', borderRadius: '8px' }
  const size = accessibleNavigation
    ? Math.max(24, Number(indicatorSize))
    : Number(indicatorSize)
  const indicatorStyle: React.CSSProperties = {
    height: `${size}px`,
    width: `${size}px`,
    margin: '10px',
    borderRadius: indicatorShape,
    backgroundColor: indicatorColor,
    cursor: 'pointer',
    transition: 'width 250ms ease, background-color 250ms ease'
  }
  const indicatorStyleActive: React.CSSProperties = {
    width: `${size * 2}px`,
    backgroundColor: activeColor
  }
  const pageIndicatorsContainerStyle: React.CSSProperties | undefined =
    indicatorBackground === 'transparent'
      ? undefined
      : {
          left: '18px',
          width: '48px',
          borderRadius: '24px',
          backgroundColor: indicatorBackground,
          margin: '12px'
        }
  const pageIndicatorsContainerClassName =
    pageIndicatorsContainerStyle !== undefined
      ? 'demo-indicator-container'
      : undefined
  const interactionProps = [
    dynamicViewport && '      dynamicViewport',
    wheelThreshold !== 0 && `      wheelThreshold={${wheelThreshold}}`,
    touchThreshold !== 10 && `      touchThreshold={${touchThreshold}}`,
    accessibleNavigation && '      accessibleNavigation',
    keyboardNavigation && '      keyboardNavigation',
    respectReducedMotion && '      respectReducedMotion',
    syncHash && '      syncHash',
    !showPageIndicators && '      showPageIndicators={false}',
    pageIndicatorsContainerStyle &&
      '      pageIndicatorsContainerStyle={pageIndicatorsContainerStyle}',
    pageIndicatorsContainerClassName &&
      '      pageIndicatorsContainerClassName={pageIndicatorsContainerClassName}',
    scrollDuration !== 'default' && `      scrollDuration={${scrollDuration}}`,
    responsiveMode !== 'fullpage' && `      responsiveMode="${responsiveMode}"`,
    !automaticScrolling && '      automaticScrolling={false}'
  ]
    .filter(Boolean)
    .join('\n')
  const codeString = `import { FullPage } from 'react-full-page-scroller'

const pageNav = ${JSON.stringify(nav, null, 2)}
${pageNavContainerStyle ? `const pageNavContainerStyle = ${JSON.stringify(pageNavContainerStyle, null, 2)}\n` : ''}
const sectionIds = ${JSON.stringify(sectionIds, null, 2)}

const indicatorStyle = ${JSON.stringify(indicatorStyle, null, 2)}

const indicatorStyleActive = ${JSON.stringify(indicatorStyleActive, null, 2)}
${pageIndicatorsContainerStyle ? `const pageIndicatorsContainerStyle = ${JSON.stringify(pageIndicatorsContainerStyle, null, 2)}\n` : ''}
${pageIndicatorsContainerClassName ? `const pageIndicatorsContainerClassName = ${JSON.stringify(pageIndicatorsContainerClassName)}\n` : ''}

export default function App() {
  return (
    <FullPage
      pageNav={pageNav}
${pageNavContainerStyle ? '      pageNavContainerStyle={pageNavContainerStyle}\n' : ''}      sectionIds={sectionIds}
      indicatorStyle={indicatorStyle}
      indicatorStyleActive={indicatorStyleActive}${interactionProps ? `\n${interactionProps}` : ''}
    >
      <div>Page 1</div>
      <div>Page 2</div>
      <div>Page 3</div>
      <div>Page 4</div>
    </FullPage>
  )
}

/* Add this CSS to your stylesheet:
body {
  margin: 0;
}
.page-nav {
  position: fixed;
  z-index: 20;
  right: 24px;
  bottom: 20px;
  display: flex;
  max-width: calc(100% - 48px);
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
}
.demo-nav-button {
  box-sizing: border-box;
  max-width: 100%;
  padding: 10px 14px;
  border-radius: 6px;
  color: white;
  cursor: pointer;
  overflow-wrap: anywhere;
}
*/`

  useEffect(() => {
    setCopyStatus('')
  }, [
    titles,
    navColor,
    navBackground,
    indicatorColor,
    activeColor,
    indicatorSize,
    indicatorShape,
    showPageIndicators,
    indicatorBackground,
    accessibleNavigation,
    keyboardNavigation,
    respectReducedMotion,
    automaticScrolling,
    responsiveMode,
    syncHash,
    dynamicViewport,
    wheelThreshold,
    touchThreshold,
    scrollDuration
  ])

  const updateTitle = (index: number, title: string): void => {
    setTitles((current) =>
      current.map((value, itemIndex) => (itemIndex === index ? title : value))
    )
  }

  const copyCode = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(codeString)
      setCopyStatus('Code copied!')
    } catch {
      setCopyStatus('Unable to copy. Please select the code manually.')
    }
  }

  return (
    <div className={accessibleNavigation ? 'demo demo-accessible' : 'demo'}>
      <FullPage
        pageNav={nav}
        pageNavContainerStyle={pageNavContainerStyle}
        sectionIds={sectionIds}
        syncHash={syncHash}
        indicatorStyle={indicatorStyle}
        indicatorStyleActive={indicatorStyleActive}
        showPageIndicators={showPageIndicators}
        pageIndicatorsContainerStyle={pageIndicatorsContainerStyle}
        pageIndicatorsContainerClassName={pageIndicatorsContainerClassName}
        accessibleNavigation={accessibleNavigation}
        keyboardNavigation={keyboardNavigation}
        respectReducedMotion={respectReducedMotion}
        scrollDuration={
          scrollDuration === 'default' ? undefined : Number(scrollDuration)
        }
        dynamicViewport={dynamicViewport}
        wheelThreshold={wheelThreshold}
        touchThreshold={touchThreshold}
        automaticScrolling={automaticScrolling}
        responsiveMode={responsiveMode}
      >
        <div className='demo-page page-home'>
          <main className='page-content hero'>
            <div className='hero-copy'>
              <span className='eyebrow'>
                React Full Page Scroller · OPEN SOURCE
              </span>
              <h1>
                One page.
                <br />
                <span>Endless possibilities.</span>
              </h1>
              <p className='lead'>
                Create full-screen experiences and explore each option live.
                Every child becomes a full-screen page.
              </p>
              <div className='install-command'>
                <span>$</span> npm install react-full-page-scroller@^0.4.0
              </div>
              <p className='version-note'>
                React 18.3.1 and 19 · Version 0.4.0 ·{' '}
                <a href='?example=panels' style={{ color: '#d4ff70' }}>
                  Preview 0.5.0
                </a>
              </p>
              <a className='github-link' href='./docs.html'>
                Read the documentation
              </a>
              <a
                className='github-link'
                href='https://github.com/ibrahim-ih/react-full-page-scroller'
              >
                View on GitHub <span aria-hidden='true'>↗</span>
              </a>
            </div>
            <div className='hero-art' aria-hidden='true'>
              <div className='art-window'>
                <div className='art-top'>
                  <i />
                  <i />
                  <i />
                </div>
                <div className='art-body'>
                  <div className='art-line short' />
                  <div className='art-line' />
                  <div className='art-line medium' />
                  <div className='art-block'>
                    01 <span>↓</span>
                  </div>
                </div>
              </div>
              <span className='art-label'>SCROLL TO EXPLORE ↘</span>
            </div>
          </main>
          <div className='page-hint'>
            Scroll to explore <span>↓</span>
          </div>
        </div>

        <div className='demo-page page-navigation'>
          <section
            className='page-content section-layout'
            aria-labelledby='navigation-title'
          >
            <div className='section-copy'>
              <span className='eyebrow'>01 / NAVIGATION</span>
              <h2 id='navigation-title'>
                Your pages, <em>your words.</em>
              </h2>
              <p>
                <code>pageNav</code> matches buttons to pages by their order.
                Edit the titles and watch the navigation below.
              </p>
              <div className='property-list'>
                <span>id</span>
                <span>title</span>
                <span>className</span>
                <span>style</span>
              </div>
              <details className='nested-demo'>
                <summary>Try nested scrolling</summary>
                <p>
                  Scroll inside this box. At its edge, scrolling can continue in
                  the surrounding page or navigate to another section.
                </p>
                <div
                  className='nested-demo-content'
                  role='region'
                  aria-label='Nested scrolling example'
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (
                      event.altKey ||
                      event.ctrlKey ||
                      event.metaKey ||
                      event.shiftKey
                    ) {
                      return
                    }
                    const delta =
                      event.key === 'ArrowDown'
                        ? 40
                        : event.key === 'ArrowUp'
                          ? -40
                          : 0
                    const region = event.currentTarget
                    if (
                      (delta > 0 &&
                        region.scrollTop + region.clientHeight <
                          region.scrollHeight - 1) ||
                      (delta < 0 && region.scrollTop > 0)
                    ) {
                      event.preventDefault()
                      region.scrollTop += delta
                    }
                  }}
                >
                  <p>One section can contain its own scrollable content.</p>
                  <p>Wheel, touch, or use the arrow keys inside this box.</p>
                  <p>The rest of the page stays in place while it scrolls.</p>
                  <p>
                    Keep scrolling at the edge to continue through the page.
                  </p>
                </div>
              </details>
            </div>
            <div className='control-card'>
              <div className='card-heading'>
                <span>EDITOR</span>
                <span>01 — 04</span>
              </div>
              <h3>Customize navigation</h3>
              <div className='title-fields'>
                {titles.map((title, index) => (
                  <label key={index}>
                    <span>Page 0{index + 1}</span>
                    <input
                      type='text'
                      value={title}
                      maxLength={18}
                      onChange={(event) =>
                        updateTitle(index, event.target.value)
                      }
                    />
                  </label>
                ))}
              </div>
              <label className='color-field'>
                <span>Button color</span>
                <input
                  type='color'
                  value={navColor}
                  onChange={(event) => setNavColor(event.target.value)}
                />
              </label>
              <label className='select-field'>
                <span>Navigation background</span>
                <select
                  value={navBackground}
                  onChange={(event) => setNavBackground(event.target.value)}
                >
                  <option value='transparent'>None</option>
                  <option value='#ffffff'>Light</option>
                  <option value='#101e31'>Dark</option>
                </select>
              </label>
              <p className='card-note'>
                Navigation background uses the{' '}
                <code>pageNavContainerStyle</code> prop.
              </p>
              <p className='card-note'>
                An empty title hides its navigation button. In accessible mode,
                whitespace-only titles are also hidden.
              </p>
            </div>
          </section>
        </div>

        <div className='demo-page page-indicators'>
          <section
            className='page-content section-layout'
            aria-labelledby='indicator-title'
          >
            <div className='section-copy'>
              <span className='eyebrow'>02 / INDICATORS</span>
              <h2 id='indicator-title'>
                The details <em>make the difference.</em>
              </h2>
              <p>
                Style the indicators on the left with{' '}
                <code>indicatorStyle</code> and{' '}
                <code>indicatorStyleActive</code>. Click them to navigate.
              </p>
              <div className='property-list'>
                <span>indicatorStyle</span>
                <span>indicatorStyleActive</span>
              </div>
            </div>
            <div className='control-card'>
              <div className='card-heading'>
                <span>EDITOR</span>
                <span>LIVE</span>
              </div>
              <h3>Customize indicators</h3>
              <label className='color-field'>
                <span>Default color</span>
                <input
                  type='color'
                  value={indicatorColor}
                  onChange={(event) => setIndicatorColor(event.target.value)}
                />
              </label>
              <label className='color-field'>
                <span>Active color</span>
                <input
                  type='color'
                  value={activeColor}
                  onChange={(event) => setActiveColor(event.target.value)}
                />
              </label>
              <label className='select-field'>
                <span>Size</span>
                <select
                  value={indicatorSize}
                  onChange={(event) => setIndicatorSize(event.target.value)}
                >
                  <option value='8'>Small</option>
                  <option value='10'>Medium</option>
                  <option value='14'>Large</option>
                </select>
              </label>
              <label className='select-field'>
                <span>Shape</span>
                <select
                  value={indicatorShape}
                  onChange={(event) => setIndicatorShape(event.target.value)}
                >
                  <option value='50%'>Round</option>
                  <option value='0'>Square</option>
                </select>
              </label>
              <label className='select-field'>
                <span>Indicator background</span>
                <select
                  value={indicatorBackground}
                  onChange={(event) =>
                    setIndicatorBackground(event.target.value)
                  }
                >
                  <option value='transparent'>None</option>
                  <option value='#ffffff'>Light</option>
                  <option value='#101e31'>Dark</option>
                </select>
              </label>
              <details className='interaction-details'>
                <summary>Interaction options</summary>
                <p>
                  Accessible mode uses indicators at least 24px wide and high.
                </p>
                <label>
                  <input
                    type='checkbox'
                    checked={showPageIndicators}
                    onChange={(event) =>
                      setShowPageIndicators(event.target.checked)
                    }
                  />
                  Show page indicators (showPageIndicators)
                </label>
                <label>
                  <input
                    type='checkbox'
                    checked={accessibleNavigation}
                    onChange={(event) =>
                      setAccessibleNavigation(event.target.checked)
                    }
                  />
                  Accessible navigation
                </label>
                <label>
                  <input
                    type='checkbox'
                    checked={keyboardNavigation}
                    onChange={(event) =>
                      setKeyboardNavigation(event.target.checked)
                    }
                  />
                  Keyboard navigation
                </label>
                <label>
                  <input
                    type='checkbox'
                    checked={respectReducedMotion}
                    onChange={(event) =>
                      setRespectReducedMotion(event.target.checked)
                    }
                  />
                  Respect reduced motion
                </label>
                <label className='select-field'>
                  <span>Transition duration</span>
                  <select
                    aria-label='Transition duration'
                    value={scrollDuration}
                    onChange={(event) => setScrollDuration(event.target.value)}
                  >
                    <option value='default'>Browser default</option>
                    <option value='0'>Instant</option>
                    <option value='300'>300 ms</option>
                    <option value='600'>600 ms</option>
                  </select>
                </label>
                <label className='select-field'>
                  <span>Responsive layout</span>
                  <select
                    value={responsiveMode}
                    onChange={(event) => {
                      const mode = event.target.value
                      if (
                        mode !== 'fullpage' &&
                        mode !== 'flow' &&
                        mode !== 'breakpoint'
                      ) {
                        throw new Error(`Unknown responsive layout: ${mode}`)
                      }
                      setResponsiveMode(mode)
                    }}
                  >
                    <option value='fullpage'>Full page</option>
                    <option value='flow'>Normal flow</option>
                    <option value='breakpoint'>Flow at 768px or less</option>
                  </select>
                </label>
                <label>
                  <input
                    type='checkbox'
                    checked={automaticScrolling}
                    onChange={(event) =>
                      setAutomaticScrolling(event.target.checked)
                    }
                  />
                  Automatic wheel and touch navigation
                </label>
                <label>
                  <input
                    type='checkbox'
                    checked={syncHash}
                    onChange={(event) => setSyncHash(event.target.checked)}
                  />
                  Sync page to browser history
                </label>
                <fieldset className='gesture-options'>
                  <legend>New in 0.4.0</legend>
                  <label>
                    <input
                      type='checkbox'
                      checked={dynamicViewport}
                      onChange={(event) =>
                        setDynamicViewport(event.target.checked)
                      }
                    />
                    Dynamic viewport height
                  </label>
                  <label className='select-field'>
                    <span>Wheel threshold</span>
                    <select
                      value={wheelThreshold}
                      onChange={(event) =>
                        setWheelThreshold(Number(event.target.value))
                      }
                    >
                      <option value={0}>0 px (default)</option>
                      <option value={8}>8 px</option>
                      <option value={24}>24 px</option>
                    </select>
                  </label>
                  <label className='select-field'>
                    <span>Touch threshold</span>
                    <select
                      value={touchThreshold}
                      onChange={(event) =>
                        setTouchThreshold(Number(event.target.value))
                      }
                    >
                      <option value={0}>0 px</option>
                      <option value={10}>10 px (default)</option>
                      <option value={24}>24 px</option>
                      <option value={48}>48 px</option>
                    </select>
                  </label>
                  <p>
                    Thresholds apply during automatic navigation, per wheel
                    event or from the start of a swipe.
                  </p>
                </fieldset>
              </details>
            </div>
          </section>
        </div>

        <div className='demo-page page-code'>
          <section
            className='page-content section-layout code-layout'
            aria-labelledby='code-title'
          >
            <div className='section-copy'>
              <span className='eyebrow'>03 / YOUR TURN</span>
              <h2 id='code-title'>
                Ready to <em>create?</em>
              </h2>
              <p>
                Your settings are ready to copy, including navigation CSS to
                adapt to your project.
              </p>
              <p>
                {usesNewOptions
                  ? 'This code requires version 0.4.0 or later.'
                  : 'This code also works with 0.3.x.'}
              </p>
              <p className='controlled-example-link'>
                <a href='?example=controlled'>
                  Try the controlled state example
                </a>{' '}
                Explore useFullPage and transition events.
              </p>
              <button className='copy-button' type='button' onClick={copyCode}>
                Copy code <span aria-hidden='true'>↗</span>
              </button>
              <p className='copy-status' role='status'>
                {copyStatus}
              </p>
              <details className='api-details'>
                <summary>Full API reference</summary>
                <dl>
                  <dt>children</dt>
                  <dd>
                    Each direct child becomes a full-screen page. Child elements
                    can provide a className and inline style for their page.
                  </dd>
                  <dt>pageNav</dt>
                  <dd>
                    Optional array of navigation items, matched to pages by
                    position. Omit it to remove the navigation bar.
                  </dd>
                  <dt>pageNav[].title</dt>
                  <dd>Required label; an empty title hides that button.</dd>
                  <dt>pageNav[].className / style</dt>
                  <dd>Optional CSS class and inline styles for each button.</dd>
                  <dt>pageNav[].id</dt>
                  <dd>
                    Deprecated optional number; navigation uses array position,
                    not this ID.
                  </dd>
                  <dt>indicatorStyle</dt>
                  <dd>
                    Optional React CSS properties applied to every indicator.
                  </dd>
                  <dt>indicatorStyleActive</dt>
                  <dd>
                    Optional React CSS properties merged over the active
                    indicator&apos;s base style.
                  </dd>
                  <dt>0.5.0 preview</dt>
                  <dd>
                    Try <code>scrollContainer</code>, <code>horizontal</code>{' '}
                    and <code>onScrollProgress</code> in the{' '}
                    <a href='?example=panels'>two-panel demo</a>. Use{' '}
                    <code>focusOnPageChange</code>,{' '}
                    <code>announcePageChanges</code> and{' '}
                    <code>getPageLabel</code> to manage focus and screen reader
                    feedback.
                  </dd>
                  <dt>New in 0.4.0</dt>
                  <dd>
                    Set <code>wheelThreshold</code> and{' '}
                    <code>touchThreshold</code> in pixels. Enable{' '}
                    <code>dynamicViewport</code> to follow mobile browser
                    controls.
                  </dd>
                  <dd>
                    Call <code>useFullPage</code> inside a page or use a ref to
                    call <code>next()</code>, <code>prev()</code>,{' '}
                    <code>getCurrentPage()</code> and{' '}
                    <code>getTotalPages()</code>. Use{' '}
                    <code>onTransitionEnd</code> when a library transition
                    finishes.
                  </dd>
                  <dt>Options added in 0.3.0</dt>
                  <dd>
                    <code>scrollLockDuration</code>, <code>scrollDuration</code>
                    , <code>automaticScrolling</code>,{' '}
                    <code>preservePageChildren</code>,{' '}
                    <code>preserveActivePage</code>,{' '}
                    <code>keyboardNavigation</code>,{' '}
                    <code>keyboardNavigationLabel</code>,{' '}
                    <code>sectionIds</code>, <code>syncHash</code>,{' '}
                    <code>showPageNav</code>, <code>showPageIndicators</code>,{' '}
                    <code>pageNavContainerClassName</code>,{' '}
                    <code>pageNavContainerStyle</code>,{' '}
                    <code>pageIndicatorsContainerClassName</code>,{' '}
                    <code>pageIndicatorsContainerStyle</code>,{' '}
                    <code>responsiveMode</code>,{' '}
                    <code>responsiveBreakpoint</code>, <code>pageIndex</code>,{' '}
                    <code>initialPageIndex</code>,{' '}
                    <code>onPageIndexChange</code>,{' '}
                    <code>onBeforePageChange</code>,{' '}
                    <code>onAfterPageChange</code>,{' '}
                    <code>accessibleNavigation</code>,{' '}
                    <code>getPageIndicatorLabel</code>,{' '}
                    <code>respectReducedMotion</code> and{' '}
                    <code>realignOnResize</code> are available since 0.3.0. See
                    the{' '}
                    <a href='https://github.com/ibrahim-ih/react-full-page-scroller/blob/develop/README.md#api'>
                      README API reference
                    </a>{' '}
                    for their behavior and defaults.
                  </dd>
                </dl>
                <p>
                  Scroll between pages, or click a navigation button or
                  indicator to jump directly to a page. The editor above shows a
                  selection of CSS properties; you can supply other React CSS
                  properties in your code.
                </p>
              </details>
            </div>
            <div className='code-card'>
              <div className='card-heading'>
                <span>APP.JSX</span>
                <span>YOUR SETTINGS</span>
              </div>
              <SyntaxHighlighter language='javascript' style={dark}>
                {codeString}
              </SyntaxHighlighter>
            </div>
          </section>
        </div>
      </FullPage>
    </div>
  )
}

export default App
