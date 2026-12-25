import React from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { act, fireEvent, render, screen } from '@testing-library/react'
import FullPage from '../index'

describe('responsive layout mode', () => {
  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('uses normal document flow and leaves native input available', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { container } = render(
      <FullPage
        responsiveMode='flow'
        keyboardNavigation
        accessibleNavigation
        preservePageChildren
      >
        <section data-testid='long-page' style={{ minHeight: '1400px' }}>
          Long page content
        </section>
        <section data-testid='next-page'>Next page</section>
      </FullPage>
    )
    const scroller = container.firstElementChild as HTMLElement
    const page = screen.getByTestId('long-page').parentElement

    expect(page?.style.height).toBe('auto')
    expect(page?.style.minHeight).toBe('100vh')
    expect(page?.style.width).toBe('100%')

    const wheel = new WheelEvent('wheel', {
      deltaY: 100,
      bubbles: true,
      cancelable: true
    })
    fireEvent(scroller, wheel)
    expect(wheel.defaultPrevented).toBe(false)

    fireEvent.touchStart(scroller, {
      touches: [{ clientX: 100, clientY: 200 }]
    })
    const touchMove = new Event('touchmove', {
      bubbles: true,
      cancelable: true
    })
    Object.defineProperty(touchMove, 'touches', {
      value: [{ clientX: 100, clientY: 100 }]
    })
    fireEvent(scroller, touchMove)
    expect(touchMove.defaultPrevented).toBe(false)

    scroller.focus()
    expect(fireEvent.keyDown(scroller, { key: 'End' })).toBe(true)
    const key = new KeyboardEvent('keydown', {
      key: 'PageDown',
      bubbles: true,
      cancelable: true
    })
    fireEvent(scroller, key)
    expect(key.defaultPrevented).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('preserves child min-height styles in the default full-page layout', () => {
    const { container } = render(
      <FullPage>
        <div style={{ minHeight: '1400px' }}>Tall content</div>
      </FullPage>
    )
    const page = container.firstElementChild?.firstElementChild as HTMLElement

    expect(page.style.minHeight).toBe('1400px')
  })

  it('hydrates breakpoint markup before switching to normal flow', async () => {
    jest.spyOn(window, 'innerWidth', 'get').mockReturnValue(390)
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const app = (
      <FullPage responsiveMode='breakpoint'>
        <div>Hydrated page</div>
      </FullPage>
    )
    const container = document.createElement('div')
    container.innerHTML = renderToString(app)
    const page = container.firstElementChild?.firstElementChild as HTMLElement
    expect(page.style.height).toBe('100vh')
    document.body.appendChild(container)
    const hydrationErrors: unknown[] = []
    let root: ReturnType<typeof hydrateRoot> | undefined

    await act(async () => {
      root = hydrateRoot(container, app, {
        onRecoverableError: (error) => hydrationErrors.push(error)
      })
    })

    expect(hydrationErrors).toEqual([])
    expect(page.style.height).toBe('auto')

    await act(async () => root?.unmount())
    container.remove()
  })

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid responsive breakpoint %s',
    (responsiveBreakpoint) => {
      expect(() =>
        render(
          <FullPage
            responsiveMode='breakpoint'
            responsiveBreakpoint={responsiveBreakpoint}
          >
            <div>Page</div>
          </FullPage>
        )
      ).toThrow(RangeError)
    }
  )

  it('switches at the configured breakpoint and preserves the active section', () => {
    jest.useFakeTimers()
    let viewportWidth = 1024
    let scrollY = 0
    jest
      .spyOn(window, 'innerWidth', 'get')
      .mockImplementation(() => viewportWidth)
    jest.spyOn(window, 'scrollY', 'get').mockImplementation(() => scrollY)
    jest
      .spyOn(document.body, 'getBoundingClientRect')
      .mockImplementation(() => new DOMRect(0, -scrollY, 1024, 3000))
    const scrollTo = jest
      .spyOn(window, 'scrollTo')
      .mockImplementation(
        (xOrOptions: number | ScrollToOptions, y?: number) => {
          scrollY =
            typeof xOrOptions === 'number' ? (y ?? 0) : (xOrOptions.top ?? 0)
        }
      )
    render(
      <FullPage
        responsiveMode='breakpoint'
        responsiveBreakpoint={768}
        accessibleNavigation
        pageNav={[{ title: 'First' }, { title: 'Second' }]}
        preservePageChildren
      >
        <section data-testid='first-page'>First page</section>
        <section data-testid='second-page'>Second page</section>
      </FullPage>
    )
    const firstPage = screen.getByTestId('first-page').parentElement
    const secondPage = screen.getByTestId('second-page').parentElement
    ;[firstPage, secondPage].forEach((page, index) => {
      jest
        .spyOn(page as HTMLElement, 'getBoundingClientRect')
        .mockImplementation(() => {
          const pageHeight = page?.style.height === 'auto' ? 1200 : 600
          return new DOMRect(0, index * pageHeight - scrollY, 1024, pageHeight)
        })
    })

    expect(firstPage?.style.height).toBe('100vh')
    expect(firstPage?.style.width).toBe('100vw')
    fireEvent.click(screen.getByRole('button', { name: 'Second' }))
    expect(scrollTo).toHaveBeenLastCalledWith(0, 600)

    viewportWidth = 768
    fireEvent(window, new Event('resize'))
    expect(firstPage?.style.height).toBe('auto')
    expect(firstPage?.style.width).toBe('100%')
    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 0,
      top: 1200,
      behavior: 'instant'
    })

    viewportWidth = 769
    fireEvent(window, new Event('resize'))
    expect(firstPage?.style.height).toBe('100vh')
    expect(firstPage?.style.width).toBe('100vw')
    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 0,
      top: 600,
      behavior: 'instant'
    })
    expect(screen.getByRole('button', { name: 'Second' })).toHaveAttribute(
      'aria-current',
      'page'
    )
  })
})
