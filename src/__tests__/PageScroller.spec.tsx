import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import Page from '../Page'
import PageIndicator from '../PageIndicator'
import PageNav from '../PageNav'
import PageScroller from '../PageScroller'

describe('PageScroller', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('renders pages, navigation, and indicators', async () => {
    const { container, findByText } = render(
      <PageScroller>
        <Page pageNav={[{ title: 'First page' }]}>
          <div>Page content</div>
        </Page>
        <PageNav />
        <PageIndicator />
      </PageScroller>
    )

    expect(await findByText('Page content')).toBeVisible()
    expect(screen.getByText('First page')).toBeVisible()
    expect(container.querySelector('.page-nav')).toBeInTheDocument()
    expect(container.firstElementChild?.children).toHaveLength(3)
  })

  it('cleans up global listeners and the scroll lock under Strict Mode', () => {
    jest.useFakeTimers()
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const addListener = jest.spyOn(window, 'addEventListener')
    const removeListener = jest.spyOn(window, 'removeEventListener')
    const listenerTypes = new Set([
      'scroll',
      'resize',
      'wheel',
      'touchstart',
      'touchmove',
      'touchend',
      'touchcancel',
      'hashchange',
      'popstate'
    ])
    const originalUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`
    const { container, unmount } = render(
      <React.StrictMode>
        <PageScroller sectionIds={['first', 'second']} syncHash>
          <Page>First</Page>
          <Page>Second</Page>
        </PageScroller>
      </React.StrictMode>
    )

    try {
      const registrations = addListener.mock.calls.filter(([type]) =>
        listenerTypes.has(type)
      )
      const registrationsForType = (type: string) =>
        registrations.filter(([registeredType]) => registeredType === type)
      const removalsForType = (type: string) => {
        const listeners = registrationsForType(type).map(
          ([, listener]) => listener
        )
        return removeListener.mock.calls.filter(
          ([removedType, listener]) =>
            removedType === type && listeners.includes(listener)
        )
      }

      for (const type of listenerTypes) {
        expect(
          registrationsForType(type).length - removalsForType(type).length
        ).toBe(1)
      }
      expect(registrations.length).toBeGreaterThan(listenerTypes.size)

      fireEvent.wheel(container.firstElementChild as Element, { deltaY: 100 })
      expect(jest.getTimerCount()).toBe(1)

      unmount()

      for (const type of listenerTypes) {
        expect(removalsForType(type)).toHaveLength(
          registrationsForType(type).length
        )
      }
      expect(jest.getTimerCount()).toBe(0)
    } finally {
      unmount()
      window.history.replaceState(window.history.state, '', originalUrl)
      jest.useRealTimers()
    }
  })

  it('updates children and clamps the active page when pages are removed', () => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})

    const renderPages = (count: number) => {
      const pageNav = Array.from({ length: count }, (_, index) => ({
        title: `Navigation ${index + 1}`
      }))

      return (
        <PageScroller>
          <PageNav />
          <PageIndicator />
          {pageNav.map((_, index) => (
            <Page key={index} pageNav={pageNav}>
              <div>Page {index + 1}</div>
            </Page>
          ))}
        </PageScroller>
      )
    }

    const { container, rerender } = render(renderPages(2))
    rerender(renderPages(3))

    expect(screen.getByText('Page 3')).toBeVisible()
    expect(container.querySelector('.page-nav')?.children).toHaveLength(3)

    fireEvent.click(screen.getByText('Navigation 3'))
    rerender(renderPages(1))

    const scroller = container.firstElementChild
    expect(screen.queryByText('Page 2')).not.toBeInTheDocument()
    expect(scroller?.children).toHaveLength(3)
    expect(container.querySelector('.page-nav')?.children).toHaveLength(1)
    expect(scroller?.children[1].firstElementChild).toHaveStyle({
      width: '20px'
    })
  })

  it('prevents large wheel movements before navigating and during the lock', () => {
    jest.useFakeTimers()
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { container, unmount } = render(
      <PageScroller>
        <Page>First</Page>
        <Page>Second</Page>
        <Page>Third</Page>
      </PageScroller>
    )
    const target = container.firstElementChild as Element
    const wheel = () =>
      new WheelEvent('wheel', {
        deltaY: 2500,
        bubbles: true,
        cancelable: true
      })

    try {
      const zoom = new WheelEvent('wheel', {
        deltaY: 100,
        ctrlKey: true,
        bubbles: true,
        cancelable: true
      })
      fireEvent(target, zoom)
      expect(zoom.defaultPrevented).toBe(false)
      expect(scrollTo).not.toHaveBeenCalled()

      const handled = wheel()
      handled.preventDefault()
      fireEvent(target, handled)
      expect(handled.defaultPrevented).toBe(true)
      expect(scrollTo).not.toHaveBeenCalled()

      const first = wheel()
      fireEvent(target, first)
      expect(first.defaultPrevented).toBe(true)
      expect(scrollTo).toHaveBeenLastCalledWith(0, window.innerHeight)

      const locked = wheel()
      fireEvent(target, locked)
      expect(locked.defaultPrevented).toBe(true)
      expect(scrollTo).toHaveBeenCalledTimes(1)

      act(() => jest.advanceTimersByTime(1000))
      fireEvent(target, wheel())
      expect(scrollTo).toHaveBeenLastCalledWith(0, 2 * window.innerHeight)
    } finally {
      unmount()
      jest.useRealTimers()
    }
  })

  it('leaves native controls, selected text, and unrelated targets alone', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { container, getByLabelText, getByText, unmount } = render(
      <PageScroller>
        <Page>
          <div>
            <input aria-label='Editable input' />
            <div>Selectable text</div>
            <div contentEditable suppressContentEditableWarning>
              Editable content
            </div>
          </div>
        </Page>
        <Page>Second</Page>
      </PageScroller>
    )
    const input = getByLabelText('Editable input')
    const inputWheel = new WheelEvent('wheel', {
      deltaY: 100,
      bubbles: true,
      cancelable: true
    })
    const selection = window.getSelection()
    const range = document.createRange()
    const selectable = getByText('Selectable text')

    try {
      fireEvent(input, inputWheel)
      expect(inputWheel.defaultPrevented).toBe(false)

      const contentEditable = container.querySelector('[contenteditable]')
      expect(contentEditable).not.toBeNull()
      const editableWheel = new WheelEvent('wheel', {
        deltaY: 100,
        bubbles: true,
        cancelable: true
      })
      fireEvent(contentEditable as Element, editableWheel)
      expect(editableWheel.defaultPrevented).toBe(false)

      fireEvent.touchStart(input, {
        touches: [{ clientX: 100, clientY: 200 }]
      })
      const inputSwipe = new Event('touchmove', {
        bubbles: true,
        cancelable: true
      })
      Object.defineProperty(inputSwipe, 'touches', {
        value: [{ clientX: 100, clientY: 100 }]
      })
      fireEvent(input, inputSwipe)
      expect(inputSwipe.defaultPrevented).toBe(false)

      range.selectNodeContents(selectable)
      selection?.addRange(range)
      const selectedTextWheel = new WheelEvent('wheel', {
        deltaY: 100,
        bubbles: true,
        cancelable: true
      })
      fireEvent(selectable, selectedTextWheel)
      expect(selectedTextWheel.defaultPrevented).toBe(false)
      selection?.removeAllRanges()

      const outside = document.createElement('div')
      document.body.appendChild(outside)
      try {
        const outsideWheel = new WheelEvent('wheel', {
          deltaY: 100,
          bubbles: true,
          cancelable: true
        })
        fireEvent(outside, outsideWheel)
        expect(outsideWheel.defaultPrevented).toBe(false)
      } finally {
        outside.remove()
      }

      expect(scrollTo).not.toHaveBeenCalled()
    } finally {
      selection?.removeAllRanges()
      unmount()
    }
  })

  it('lets the browser handle wheel input at page boundaries', () => {
    jest.useFakeTimers()
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { container, unmount } = render(
      <PageScroller>
        <Page>First</Page>
        <Page>Second</Page>
      </PageScroller>
    )
    const target = container.firstElementChild as Element
    const wheel = (deltaY: number) =>
      new WheelEvent('wheel', {
        deltaY,
        bubbles: true,
        cancelable: true
      })

    try {
      const atFirstPage = wheel(-100)
      fireEvent(target, atFirstPage)
      expect(atFirstPage.defaultPrevented).toBe(false)

      const nextPage = wheel(100)
      fireEvent(target, nextPage)
      expect(nextPage.defaultPrevented).toBe(true)
      expect(scrollTo).toHaveBeenCalledTimes(1)

      act(() => jest.advanceTimersByTime(1000))
      const atLastPage = wheel(100)
      fireEvent(target, atLastPage)
      expect(atLastPage.defaultPrevented).toBe(false)
      expect(scrollTo).toHaveBeenCalledTimes(1)
    } finally {
      unmount()
      jest.useRealTimers()
    }
  })

  it('handles wheel input only for the scroller containing its target', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { container, unmount } = render(
      <>
        <PageScroller>
          <Page>First instance</Page>
          <Page>Second page</Page>
        </PageScroller>
        <PageScroller>
          <Page>Third page</Page>
          <Page>Fourth page</Page>
        </PageScroller>
      </>
    )
    const secondScroller = container.children[1]
    const wheel = new WheelEvent('wheel', {
      deltaY: 100,
      bubbles: true,
      cancelable: true
    })

    try {
      fireEvent(secondScroller, wheel)
      expect(wheel.defaultPrevented).toBe(true)
      expect(scrollTo).toHaveBeenCalledTimes(1)
    } finally {
      unmount()
    }
  })

  it('allows nested content to scroll and navigates at its edge', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { getByTestId } = render(
      <PageScroller>
        <Page>
          <div>
            <div data-testid='nested' style={{ overflowY: 'auto' }}>
              Content
            </div>
          </div>
        </Page>
        <Page>Second</Page>
      </PageScroller>
    )
    const nested = getByTestId('nested')
    Object.defineProperties(nested, {
      clientHeight: { value: 100 },
      scrollHeight: { value: 300 },
      scrollTop: { value: 0, writable: true }
    })
    const wheel = () =>
      new WheelEvent('wheel', {
        deltaY: 100,
        bubbles: true,
        cancelable: true
      })

    const innerScroll = wheel()
    fireEvent(nested, innerScroll)
    expect(innerScroll.defaultPrevented).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()

    nested.scrollTop = 200
    const reverse = new WheelEvent('wheel', {
      deltaY: -100,
      bubbles: true,
      cancelable: true
    })
    fireEvent(nested, reverse)
    expect(reverse.defaultPrevented).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()

    const pageScroll = wheel()
    fireEvent(nested, pageScroll)
    expect(pageScroll.defaultPrevented).toBe(true)
    expect(scrollTo).toHaveBeenCalledWith(0, window.innerHeight)
  })

  it('prevents touch overscroll without treating a horizontal gesture as navigation', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { container } = render(
      <PageScroller>
        <Page>First</Page>
        <Page>Second</Page>
        <Page>Third</Page>
      </PageScroller>
    )
    const target = container.firstElementChild as Element

    fireEvent.touchStart(target, {
      touches: [{ clientX: 100, clientY: 200 }]
    })
    const atFirstPage = new Event('touchmove', {
      bubbles: true,
      cancelable: true
    })
    Object.defineProperty(atFirstPage, 'touches', {
      value: [{ clientX: 100, clientY: 300 }]
    })
    fireEvent(target, atFirstPage)
    expect(atFirstPage.defaultPrevented).toBe(false)

    fireEvent.touchEnd(target)
    fireEvent.touchStart(target, {
      touches: [{ clientX: 100, clientY: 200 }]
    })
    fireEvent.touchMove(target, {
      touches: [{ clientX: 150, clientY: 195 }],
      cancelable: true
    })
    expect(scrollTo).not.toHaveBeenCalled()

    const swipe = new Event('touchmove', { bubbles: true, cancelable: true })
    Object.defineProperty(swipe, 'touches', {
      value: [{ clientX: 100, clientY: 100 }]
    })
    fireEvent(target, swipe)
    expect(swipe.defaultPrevented).toBe(true)
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenLastCalledWith(0, window.innerHeight)

    fireEvent.touchMove(target, {
      touches: [{ clientX: 100, clientY: 0 }],
      cancelable: true
    })
    expect(scrollTo).toHaveBeenCalledTimes(1)
    fireEvent.touchEnd(target)
  })
})
