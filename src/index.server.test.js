/**
 * @jest-environment node
 */

import React from 'react'
import { renderToString } from 'react-dom/server'
import FullPage from '.'

describe('FullPage server rendering', () => {
  it('does not publish scroll progress before mounting', () => {
    const report = jest.fn()
    renderToString(
      <FullPage onScrollProgress={report}>
        <div>One</div>
        <div>Two</div>
      </FullPage>
    )
    expect(report).not.toHaveBeenCalled()
  })

  it('sizes container pages without browser globals', () => {
    const html = renderToString(
      <FullPage scrollContainer dynamicViewport>
        <div>Page</div>
      </FullPage>
    )
    expect(html).toContain('overflow-y:auto')
    expect(html).toContain('height:100%;width:100%')
  })

  it('renders pages without accessing browser globals', () => {
    expect(typeof window).toBe('undefined')
    expect(
      renderToString(
        <FullPage>
          <div>Page</div>
        </FullPage>
      )
    ).toContain('<div style="height:100vh;width:100vw">Page</div>')
  })

  it('renders a stable viewport fallback without browser globals', () => {
    const html = renderToString(
      <FullPage dynamicViewport realignOnResize>
        <div>Page</div>
      </FullPage>
    )
    expect(html).toContain('height:var(--rfps-viewport-height, 100vh)')
    expect(html).not.toContain('100dvh')
  })

  it('renders fixed layout consistently for breakpoint mode during SSR', () => {
    expect(
      renderToString(
        <FullPage responsiveMode='breakpoint' responsiveBreakpoint={768}>
          <div>Page</div>
        </FullPage>
      )
    ).toContain('<div style="height:100vh;width:100vw">Page</div>')
  })

  it('renders normal flow consistently for explicit flow mode during SSR', () => {
    expect(
      renderToString(
        <FullPage responsiveMode='flow'>
          <div>Page</div>
        </FullPage>
      )
    ).toContain(
      '<div style="height:auto;min-height:100vh;width:100%">Page</div>'
    )
  })
})
