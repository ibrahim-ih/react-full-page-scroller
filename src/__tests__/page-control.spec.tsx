import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import FullPage, { type FullPageHandle } from '../index'
import type { PageChangeEvent } from '../types'

describe('controlled and imperative page navigation', () => {
  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('starts at initialPageIndex and exposes bounded imperative navigation', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const ref = React.createRef<FullPageHandle>()
    const { unmount } = render(
      <FullPage
        ref={ref}
        initialPageIndex={1}
        automaticScrolling={false}
        keyboardNavigation
        accessibleNavigation
      >
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )

    expect(
      screen.getByRole('button', { name: 'Go to page 2' })
    ).toHaveAttribute('aria-current', 'page')
    expect(scrollTo).toHaveBeenCalledWith(0, window.innerHeight)
    expect(ref.current?.goToPage(-1)).toBe(false)
    expect(ref.current?.goToPage(2)).toBe(false)
    act(() => {
      expect(ref.current?.goToPage(0)).toBe(true)
    })
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0)
    unmount()
  })

  it('orders controlled navigation callbacks and waits for the controlled prop', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const events: string[] = []
    let changeEvent: PageChangeEvent | undefined
    const ref = React.createRef<FullPageHandle>()

    const ControlledScroller = () => {
      const [pageIndex, setPageIndex] = React.useState(0)
      return (
        <FullPage
          ref={ref}
          pageIndex={pageIndex}
          onBeforePageChange={(event) => {
            events.push(`before:${event.trigger}`)
          }}
          onPageIndexChange={(index, event) => {
            events.push(`change:${event.trigger}`)
            changeEvent = event
            setPageIndex(index)
          }}
          onAfterPageChange={(event) => {
            events.push(`after:${event.trigger}`)
          }}
          accessibleNavigation
          pageNav={[{ title: 'First' }, { title: 'Second' }]}
        >
          <div>First page</div>
          <div>Second page</div>
        </FullPage>
      )
    }

    render(<ControlledScroller />)
    fireEvent.click(screen.getByRole('button', { name: 'Second' }))

    expect(events).toEqual([
      'before:navigation',
      'change:navigation',
      'after:navigation'
    ])
    expect(changeEvent).toEqual({
      previousIndex: 0,
      nextIndex: 1,
      trigger: 'navigation'
    })
    expect(scrollTo).toHaveBeenCalledWith(0, window.innerHeight)
    act(() => {
      expect(ref.current?.goToPage(0)).toBe(true)
    })
    expect(events.slice(-3)).toEqual([
      'before:imperative',
      'change:imperative',
      'after:imperative'
    ])
  })

  it('allows retries after an ignored request and commits only the latest target', () => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const ref = React.createRef<FullPageHandle>()
    const after = jest.fn()
    const change = jest.fn(() => {
      expect(ref.current?.goToPage(1)).toBe(false)
    })
    const pages = (index: number) => (
      <FullPage
        ref={ref}
        pageIndex={index}
        onPageIndexChange={change}
        onAfterPageChange={after}
      >
        <div>A</div>
        <div>B</div>
        <div>C</div>
      </FullPage>
    )
    const { rerender } = render(pages(0))
    expect(ref.current?.goToPage(1)).toBe(true)
    expect(ref.current?.goToPage(1)).toBe(true)
    expect(ref.current?.goToPage(2)).toBe(true)
    expect(change).toHaveBeenCalledTimes(3)
    expect(after).not.toHaveBeenCalled()
    rerender(pages(2))
    expect(after).toHaveBeenCalledTimes(1)
    expect(after).toHaveBeenCalledWith({
      previousIndex: 0,
      nextIndex: 2,
      trigger: 'imperative'
    })
  })

  it('reports externally controlled prop changes with the controlled trigger', () => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const onBeforePageChange = jest.fn()
    const onPageIndexChange = jest.fn()
    const onAfterPageChange = jest.fn()
    const pages = (pageIndex: number) => (
      <FullPage
        pageIndex={pageIndex}
        onBeforePageChange={onBeforePageChange}
        onPageIndexChange={onPageIndexChange}
        onAfterPageChange={onAfterPageChange}
        accessibleNavigation
      >
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )
    const { rerender } = render(pages(0))

    rerender(pages(1))

    const expectedEvent = {
      previousIndex: 0,
      nextIndex: 1,
      trigger: 'controlled'
    }
    expect(onBeforePageChange).toHaveBeenCalledWith(expectedEvent)
    expect(onPageIndexChange).not.toHaveBeenCalled()
    expect(onAfterPageChange).toHaveBeenCalledWith(expectedEvent)
    expect(
      screen.getByRole('button', { name: 'Go to page 2' })
    ).toHaveAttribute('aria-current', 'page')
  })

  it('allows onBeforePageChange to cancel component-initiated navigation', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const onBeforePageChange = jest.fn(() => false)
    const onPageIndexChange = jest.fn()
    const onAfterPageChange = jest.fn()
    const { container } = render(
      <FullPage
        onBeforePageChange={onBeforePageChange}
        onPageIndexChange={onPageIndexChange}
        onAfterPageChange={onAfterPageChange}
        accessibleNavigation
        pageNav={[{ title: 'First' }, { title: 'Second' }]}
      >
        <div>First page</div>
        <div>Second page</div>
      </FullPage>
    )

    const wheel = new WheelEvent('wheel', {
      deltaY: 100,
      bubbles: true,
      cancelable: true
    })
    fireEvent(container.firstElementChild as Element, wheel)

    expect(onBeforePageChange).toHaveBeenCalledWith({
      previousIndex: 0,
      nextIndex: 1,
      trigger: 'wheel'
    })
    expect(wheel.defaultPrevented).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()
    expect(onPageIndexChange).not.toHaveBeenCalled()
    expect(onAfterPageChange).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'First' })).toHaveAttribute(
      'aria-current',
      'page'
    )
  })

  it('reports successful wheel, touch, keyboard, and native-scroll changes', () => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const makeCallbacks = () => {
      const events: string[] = []
      return {
        events,
        onBeforePageChange: jest.fn((event: PageChangeEvent) => {
          events.push(`before:${event.trigger}`)
        }),
        onPageIndexChange: jest.fn((_index: number, event: PageChangeEvent) => {
          events.push(`change:${event.trigger}`)
        }),
        onAfterPageChange: jest.fn((event: PageChangeEvent) => {
          events.push(`after:${event.trigger}`)
        })
      }
    }

    const wheelCallbacks = makeCallbacks()
    const wheelPage = render(
      <FullPage
        onBeforePageChange={wheelCallbacks.onBeforePageChange}
        onPageIndexChange={wheelCallbacks.onPageIndexChange}
        onAfterPageChange={wheelCallbacks.onAfterPageChange}
      >
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )
    const wheelScroller = wheelPage.container.firstElementChild as Element
    fireEvent(
      wheelScroller,
      new WheelEvent('wheel', {
        deltaY: 100,
        bubbles: true,
        cancelable: true
      })
    )
    expect(wheelCallbacks.events).toEqual([
      'before:wheel',
      'change:wheel',
      'after:wheel'
    ])
    wheelPage.unmount()

    const touchCallbacks = makeCallbacks()
    const touchPage = render(
      <FullPage
        onBeforePageChange={touchCallbacks.onBeforePageChange}
        onPageIndexChange={touchCallbacks.onPageIndexChange}
        onAfterPageChange={touchCallbacks.onAfterPageChange}
      >
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )
    const touchScroller = touchPage.container.firstElementChild as Element
    fireEvent.touchStart(touchScroller, {
      touches: [{ clientX: 100, clientY: 200 }]
    })
    const touchMove = new Event('touchmove', {
      bubbles: true,
      cancelable: true
    })
    Object.defineProperty(touchMove, 'touches', {
      value: [{ clientX: 100, clientY: 100 }]
    })
    fireEvent(touchScroller, touchMove)
    expect(touchCallbacks.events).toEqual([
      'before:touch',
      'change:touch',
      'after:touch'
    ])
    touchPage.unmount()

    const keyboardCallbacks = makeCallbacks()
    const keyboardPage = render(
      <FullPage
        keyboardNavigation
        onBeforePageChange={keyboardCallbacks.onBeforePageChange}
        onPageIndexChange={keyboardCallbacks.onPageIndexChange}
        onAfterPageChange={keyboardCallbacks.onAfterPageChange}
      >
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )
    const keyboardScroller = screen.getByRole('region', {
      name: 'Full page navigation'
    })
    keyboardScroller.focus()
    fireEvent.keyDown(keyboardScroller, { key: 'ArrowDown' })
    expect(keyboardCallbacks.events).toEqual([
      'before:keyboard',
      'change:keyboard',
      'after:keyboard'
    ])
    keyboardPage.unmount()

    const onTransitionEnd = jest.fn()
    const scrollCallbacks = makeCallbacks()
    const scrollY = jest.spyOn(window, 'scrollY', 'get').mockReturnValue(0)
    const nativeScrollPage = render(
      <FullPage
        automaticScrolling={false}
        onBeforePageChange={scrollCallbacks.onBeforePageChange}
        onPageIndexChange={scrollCallbacks.onPageIndexChange}
        onAfterPageChange={scrollCallbacks.onAfterPageChange}
        onTransitionEnd={onTransitionEnd}
      >
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )
    jest
      .spyOn(
        nativeScrollPage.container.firstElementChild as Element,
        'getBoundingClientRect'
      )
      .mockImplementation(
        () =>
          new DOMRect(
            0,
            -window.scrollY,
            window.innerWidth,
            2 * window.innerHeight
          )
      )
    scrollY.mockReturnValue(window.innerHeight)
    fireEvent.scroll(window)
    expect(scrollCallbacks.events).toEqual([
      'before:scroll',
      'change:scroll',
      'after:scroll'
    ])
    expect(onTransitionEnd).not.toHaveBeenCalled()
    nativeScrollPage.unmount()
  })

  it('emits one ordered callback pair for each navigation that interrupts a scroll', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const events: string[] = []

    const ControlledScroller = () => {
      const [pageIndex, setPageIndex] = React.useState(0)
      return (
        <FullPage
          pageIndex={pageIndex}
          onBeforePageChange={(event) => {
            events.push(`before:${event.previousIndex}:${event.nextIndex}`)
          }}
          onPageIndexChange={(index, event) => {
            events.push(`change:${event.previousIndex}:${event.nextIndex}`)
            setPageIndex(index)
          }}
          onAfterPageChange={(event) => {
            events.push(`after:${event.previousIndex}:${event.nextIndex}`)
          }}
          accessibleNavigation
          pageNav={[{ title: 'First' }, { title: 'Second' }]}
        >
          <div>First page</div>
          <div>Second page</div>
        </FullPage>
      )
    }

    render(<ControlledScroller />)
    fireEvent.click(screen.getByRole('button', { name: 'Second' }))
    fireEvent.click(screen.getByRole('button', { name: 'First' }))

    expect(events).toEqual([
      'before:0:1',
      'change:0:1',
      'after:0:1',
      'before:1:0',
      'change:1:0',
      'after:1:0'
    ])
    expect(scrollTo).toHaveBeenCalledTimes(2)
  })

  it('reports active-page changes caused by keyed child rerenders', () => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const events: string[] = []
    const pages = (names: string[]) => (
      <FullPage
        preserveActivePage
        accessibleNavigation
        pageNav={names.map((title) => ({ title }))}
        onBeforePageChange={(event) => {
          events.push(
            `before:${event.trigger}:${event.previousIndex}:${event.nextIndex}`
          )
        }}
        onPageIndexChange={(_index, event) => {
          events.push(
            `change:${event.trigger}:${event.previousIndex}:${event.nextIndex}`
          )
        }}
        onAfterPageChange={(event) => {
          events.push(
            `after:${event.trigger}:${event.previousIndex}:${event.nextIndex}`
          )
        }}
      >
        {names.map((name) => (
          <div key={name}>{name} page</div>
        ))}
      </FullPage>
    )
    const { rerender } = render(pages(['First', 'Second']))
    fireEvent.click(screen.getByRole('button', { name: 'Second' }))
    events.length = 0

    rerender(pages(['Second', 'First']))

    expect(events).toEqual([
      'before:children:1:0',
      'change:children:1:0',
      'after:children:1:0'
    ])
    expect(screen.getByRole('button', { name: 'Second' })).toHaveAttribute(
      'aria-current',
      'page'
    )
  })

  it('does not fire an after callback when a controlled request unmounts', () => {
    const onAfterPageChange = jest.fn()

    const ConditionalScroller = () => {
      const [mounted, setMounted] = React.useState(true)
      if (!mounted) return null

      return (
        <FullPage
          pageIndex={0}
          onPageIndexChange={() => setMounted(false)}
          onAfterPageChange={onAfterPageChange}
          accessibleNavigation
          pageNav={[{ title: 'First' }, { title: 'Second' }]}
        >
          <div>First page</div>
          <div>Second page</div>
        </FullPage>
      )
    }

    render(<ConditionalScroller />)
    fireEvent.click(screen.getByRole('button', { name: 'Second' }))

    expect(screen.queryByText('First page')).not.toBeInTheDocument()
    expect(onAfterPageChange).not.toHaveBeenCalled()
  })

  it('rejects invalid page indices and conflicting controlled props', () => {
    expect(() =>
      render(
        <FullPage pageIndex={2}>
          <div>First</div>
          <div>Second</div>
        </FullPage>
      )
    ).toThrow(RangeError)

    expect(() =>
      render(
        <FullPage pageIndex={0} initialPageIndex={0}>
          <div>First</div>
        </FullPage>
      )
    ).toThrow(TypeError)
  })
})
