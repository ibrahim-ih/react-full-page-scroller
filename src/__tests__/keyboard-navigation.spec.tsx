import React, { act } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import FullPage from '../index'
import Page from '../Page'
import PageScroller from '../PageScroller'

describe('focused keyboard navigation', () => {
  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('is disabled by default and does not add a focus stop', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { container } = render(
      <FullPage>
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )
    const scroller = container.firstElementChild as HTMLElement
    const event = new KeyboardEvent('keydown', {
      key: 'ArrowDown',
      bubbles: true,
      cancelable: true
    })

    expect(scroller).not.toHaveAttribute('tabindex')
    fireEvent(scroller, event)
    expect(event.defaultPrevented).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('navigates with arrow and page keys only while the region has focus', () => {
    jest.useFakeTimers()
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    render(
      <FullPage
        keyboardNavigation
        keyboardNavigationLabel='Sections'
        scrollLockDuration={200}
      >
        <div>First</div>
        <div>Second</div>
        <div>Third</div>
      </FullPage>
    )
    const scroller = screen.getByRole('region', { name: 'Sections' })
    const key = (name: string) => {
      const event = new KeyboardEvent('keydown', {
        key: name,
        bubbles: true,
        cancelable: true
      })
      fireEvent(scroller, event)
      return event
    }

    expect(scroller).toHaveAttribute('tabindex', '0')
    expect(key('ArrowDown').defaultPrevented).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()

    scroller.focus()
    expect(scroller).toHaveFocus()
    expect(key('ArrowDown').defaultPrevented).toBe(true)
    expect(scrollTo).toHaveBeenLastCalledWith(0, window.innerHeight)
    expect(key('PageDown').defaultPrevented).toBe(true)
    expect(scrollTo).toHaveBeenCalledTimes(1)

    act(() => jest.advanceTimersByTime(200))
    expect(key('PageDown').defaultPrevented).toBe(true)
    expect(scrollTo).toHaveBeenLastCalledWith(0, 2 * window.innerHeight)
    expect(key('PageDown').defaultPrevented).toBe(false)

    act(() => jest.advanceTimersByTime(200))
    expect(key('PageUp').defaultPrevented).toBe(true)
    expect(scrollTo).toHaveBeenLastCalledWith(0, window.innerHeight)
    act(() => jest.advanceTimersByTime(200))
    expect(key('ArrowUp').defaultPrevented).toBe(true)
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0)
    expect(key('ArrowUp').defaultPrevented).toBe(false)
  })

  it('jumps to both ends without intermediate changes and respects the lock', () => {
    jest.useFakeTimers()
    const scroll = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const change = jest.fn()
    render(
      <FullPage
        keyboardNavigation
        scrollLockDuration={150}
        onPageIndexChange={change}
      >
        <div>First</div>
        <div>Second</div>
        <div>Third</div>
      </FullPage>
    )
    const region = screen.getByRole('region')
    const press = (key: string) => fireEvent.keyDown(region, { key })
    expect(press('End')).toBe(true)
    region.focus()
    expect(press('Home')).toBe(true)
    expect(press('End')).toBe(false)
    expect(scroll).toHaveBeenLastCalledWith(0, 2 * window.innerHeight)
    expect(press('End')).toBe(true)
    expect(press('Home')).toBe(false)
    expect(change).toHaveBeenCalledTimes(1)
    act(() => jest.advanceTimersByTime(150))
    expect(press('Home')).toBe(false)
    expect(scroll).toHaveBeenLastCalledWith(0, 0)
    expect(change.mock.calls).toEqual([
      [2, { previousIndex: 0, nextIndex: 2, trigger: 'keyboard' }],
      [0, { previousIndex: 2, nextIndex: 0, trigger: 'keyboard' }]
    ])
    expect(region).toHaveFocus()
  })

  it('leaves canceled jumps to the browser and waits for controlled updates', () => {
    const scroll = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const change = jest.fn()
    const before = jest.fn().mockReturnValueOnce(false)
    render(
      <FullPage
        keyboardNavigation
        pageIndex={0}
        onBeforePageChange={before}
        onPageIndexChange={change}
      >
        <div>First</div>
        <div>Second</div>
        <div>Third</div>
      </FullPage>
    )
    const region = screen.getByRole('region')
    region.focus()
    expect(fireEvent.keyDown(region, { key: 'End' })).toBe(true)
    expect(change).not.toHaveBeenCalled()
    expect(fireEvent.keyDown(region, { key: 'End' })).toBe(false)
    expect(change).toHaveBeenCalledWith(
      2,
      expect.objectContaining({ trigger: 'keyboard' })
    )
    expect(scroll).not.toHaveBeenCalled()
  })

  it('leaves modifiers, Tab and focused descendants alone', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    render(
      <FullPage keyboardNavigation preservePageChildren>
        <div>
          <label>
            Name
            <input />
          </label>
          <div tabIndex={0} aria-label='Scrollable content'>
            Content
          </div>
        </div>
        <div>Second</div>
      </FullPage>
    )
    const scroller = screen.getByRole('region', {
      name: 'Full page navigation'
    })
    scroller.focus()

    for (const options of [
      { key: 'Tab' },
      { key: 'End', ctrlKey: true },
      { key: 'End', shiftKey: true },
      { key: 'ArrowDown', ctrlKey: true },
      { key: 'ArrowDown', shiftKey: true },
      { key: 'ArrowDown', altKey: true },
      { key: 'ArrowDown', metaKey: true },
      { key: 'ArrowDown', isComposing: true }
    ]) {
      const event = new KeyboardEvent('keydown', {
        ...options,
        bubbles: true,
        cancelable: true
      })
      fireEvent(scroller, event)
      expect(event.defaultPrevented).toBe(false)
    }

    for (const element of [
      screen.getByLabelText('Name'),
      screen.getByLabelText('Scrollable content')
    ]) {
      element.focus()
      const event = new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        bubbles: true,
        cancelable: true
      })
      expect(fireEvent.keyDown(element, { key: 'End' })).toBe(true)
      fireEvent(element, event)
      expect(event.defaultPrevented).toBe(false)
    }
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('lets native scrolling run outside the region and synchronizes the active page', () => {
    jest.useFakeTimers()
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const scrollY = jest.spyOn(window, 'scrollY', 'get').mockReturnValue(0)
    render(
      <FullPage
        keyboardNavigation
        preservePageChildren
        indicatorStyleActive={{ backgroundColor: 'red' }}
      >
        <div>
          <label>
            Name
            <input />
          </label>
        </div>
        <div>Second</div>
        <div>Third</div>
      </FullPage>
    )
    const scroller = screen.getByRole('region', {
      name: 'Full page navigation'
    })
    jest
      .spyOn(scroller, 'getBoundingClientRect')
      .mockImplementation(
        () => new DOMRect(0, 120 - window.scrollY, 1024, 3 * window.innerHeight)
      )
    jest
      .spyOn(document.body, 'getBoundingClientRect')
      .mockImplementation(() => new DOMRect(0, -window.scrollY, 1024, 3000))

    screen.getByLabelText('Name').focus()
    scrollY.mockReturnValue(120 + window.innerHeight)
    fireEvent.scroll(window)
    expect(scrollTo).not.toHaveBeenCalled()
    expect(scroller.lastElementChild?.children[1]).toHaveStyle({
      backgroundColor: 'rgb(255, 0, 0)'
    })

    scroller.focus()
    fireEvent.keyDown(scroller, { key: 'PageDown' })
    expect(scrollTo).toHaveBeenLastCalledWith(0, 120 + 2 * window.innerHeight)

    scrollY.mockReturnValue(120 + 1.4 * window.innerHeight)
    fireEvent.scroll(window)
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scroller.lastElementChild?.children[1]).toHaveStyle({
      backgroundColor: 'rgb(255, 0, 0)'
    })

    screen.getByLabelText('Name').focus()
    scrollY.mockReturnValue(120 + 0.4 * window.innerHeight)
    fireEvent.scroll(window)
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scroller.lastElementChild?.children[0]).toHaveStyle({
      backgroundColor: 'rgb(255, 0, 0)'
    })
  })

  it('respects a consumer handler that prevents the key event', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const onKeyDown = jest.fn((event: React.KeyboardEvent) =>
      event.preventDefault()
    )
    const { container } = render(
      <PageScroller keyboardNavigation tabIndex={0} onKeyDown={onKeyDown}>
        <Page>First</Page>
        <Page>Second</Page>
      </PageScroller>
    )
    const scroller = container.firstElementChild as HTMLElement
    scroller.focus()
    fireEvent.keyDown(scroller, { key: 'ArrowDown' })

    expect(onKeyDown).toHaveBeenCalledTimes(1)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it.each(['mount', 'enable'])(
    'synchronizes a restored scroll position on %s',
    (mode) => {
      const position = 120 + window.innerHeight
      jest.spyOn(window, 'scrollY', 'get').mockReturnValue(position)
      const scrollTo = jest
        .spyOn(window, 'scrollTo')
        .mockImplementation(() => {})
      jest
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockImplementation(function (this: HTMLElement) {
          const top = this === document.body ? -position : 120 - position
          return new DOMRect(0, top, 1024, 3000)
        })

      const pages = (enabled: boolean) => (
        <FullPage
          keyboardNavigation={enabled}
          indicatorStyleActive={{ backgroundColor: 'red' }}
        >
          <div>First</div>
          <div>Second</div>
        </FullPage>
      )
      const { rerender } = render(pages(mode === 'mount'))
      if (mode === 'enable') rerender(pages(true))
      const scroller = screen.getByRole('region', {
        name: 'Full page navigation'
      })
      expect(scroller.lastElementChild?.children[1]).toHaveStyle({
        backgroundColor: 'rgb(255, 0, 0)'
      })
      expect(scrollTo).not.toHaveBeenCalled()
    }
  )

  it('rejects an empty accessible label when keyboard navigation is enabled', () => {
    expect(() =>
      renderToString(
        <FullPage keyboardNavigation keyboardNavigationLabel='  ' />
      )
    ).toThrow('keyboardNavigationLabel')
  })

  it('hydrates the opt-in region without a markup mismatch', async () => {
    const element = (
      <FullPage keyboardNavigation keyboardNavigationLabel='Sections'>
        <div>First</div>
      </FullPage>
    )
    const container = document.createElement('div')
    container.innerHTML = renderToString(element)
    document.body.appendChild(container)
    const errors: unknown[] = []
    let root: ReturnType<typeof hydrateRoot> | undefined
    try {
      await act(async () => {
        root = hydrateRoot(container, element, {
          onRecoverableError: (error) => errors.push(error)
        })
      })
      expect(
        container.querySelector('[aria-label="Sections"]')
      ).toHaveAttribute('tabindex', '0')
      expect(errors).toEqual([])
    } finally {
      if (root) await act(async () => root?.unmount())
      container.remove()
    }
  })
})
