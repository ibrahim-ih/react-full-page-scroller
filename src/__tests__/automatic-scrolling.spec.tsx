import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import FullPage from '../index'

describe('automatic scrolling opt-out', () => {
  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('leaves wheel and touch input native and tracks native page changes', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const scrollY = jest.spyOn(window, 'scrollY', 'get').mockReturnValue(0)
    const { container } = render(
      <FullPage
        automaticScrolling={false}
        accessibleNavigation
        pageNav={[{ title: 'First' }, { title: 'Second' }]}
      >
        <div>First page</div>
        <div>Second page</div>
      </FullPage>
    )
    const scroller = container.firstElementChild as HTMLElement
    jest
      .spyOn(scroller, 'getBoundingClientRect')
      .mockImplementation(
        () => new DOMRect(0, 100 - window.scrollY, 1024, 2000)
      )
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
    const swipe = new Event('touchmove', { bubbles: true, cancelable: true })
    Object.defineProperty(swipe, 'touches', {
      value: [{ clientX: 100, clientY: 100 }]
    })
    fireEvent(scroller, swipe)
    expect(swipe.defaultPrevented).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()

    scrollY.mockReturnValue(100 + window.innerHeight)
    fireEvent.scroll(window)
    expect(screen.getByRole('button', { name: 'Second' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('releases an existing input lock when disabled and can be re-enabled', () => {
    jest.useFakeTimers()
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const pages = (automaticScrolling: boolean) => (
      <FullPage automaticScrolling={automaticScrolling}>
        <div>First</div>
        <div>Second</div>
        <div>Third</div>
      </FullPage>
    )
    const { container, rerender } = render(pages(true))
    const scroller = container.firstElementChild as HTMLElement
    const wheel = () =>
      new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true })

    fireEvent(scroller, wheel())
    expect(scrollTo).toHaveBeenCalledTimes(1)
    rerender(pages(false))
    const nativeWheel = wheel()
    fireEvent(scroller, nativeWheel)
    expect(nativeWheel.defaultPrevented).toBe(false)
    expect(scrollTo).toHaveBeenCalledTimes(1)

    rerender(pages(true))
    const enabledWheel = wheel()
    fireEvent(scroller, enabledWheel)
    expect(enabledWheel.defaultPrevented).toBe(true)
    expect(scrollTo).toHaveBeenCalledTimes(2)
  })

  it('releases the lock when disabling while a keyed active page moves', () => {
    jest.useFakeTimers()
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const pages = (names: string[], automaticScrolling: boolean) => (
      <FullPage
        automaticScrolling={automaticScrolling}
        preserveActivePage
        accessibleNavigation
        pageNav={names.map((title) => ({ title }))}
      >
        {names.map((name) => (
          <div key={name}>{name} page</div>
        ))}
      </FullPage>
    )
    const { container, rerender } = render(pages(['First', 'Second'], true))
    fireEvent.click(screen.getByRole('button', { name: 'Second' }))
    rerender(pages(['Second', 'First'], false))
    expect(screen.getByRole('button', { name: 'Second' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    const wheel = new WheelEvent('wheel', {
      deltaY: 100,
      bubbles: true,
      cancelable: true
    })
    fireEvent(container.firstElementChild as Element, wheel)
    expect(wheel.defaultPrevented).toBe(false)
    expect(scrollTo).toHaveBeenCalledTimes(2)
    expect(jest.getTimerCount()).toBe(0)
  })
})
