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
