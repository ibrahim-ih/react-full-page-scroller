import React, { act } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { fireEvent, render } from '@testing-library/react'
import FullPage from '../index'

describe('FullPage', () => {
  it('renders the scroller and page content', async () => {
    const { findByText } = render(
      <FullPage>
        <div>Full page content</div>
      </FullPage>
    )

    expect(await findByText('Full page content')).toBeInTheDocument()
  })

  it('keeps scroller options and unknown attributes off the public wrapper', () => {
    const onKeyDown = jest.fn()
    const extra = { className: 'ignored', onKeyDown, 'data-extra': 'ignored' }
    const { container } = render(
      <FullPage
        {...extra}
        keyboardNavigation
        keyboardNavigationLabel='Sections'
        scrollDuration={300}
        wheelThreshold={5}
        touchThreshold={15}
        responsiveBreakpoint={640}
        onTransitionEnd={jest.fn()}
      >
        <div>Page</div>
      </FullPage>
    )
    const wrapper = container.firstElementChild as HTMLElement
    expect(wrapper.getAttributeNames().sort()).toEqual([
      'aria-label',
      'role',
      'style',
      'tabindex'
    ])
    expect(wrapper).toHaveAttribute('aria-label', 'Sections')
    fireEvent.keyDown(wrapper, { key: 'Tab' })
    expect(onKeyDown).not.toHaveBeenCalled()
  })

  it('uses the configured scroll lock duration for navigation', () => {
    jest.useFakeTimers()
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const pages = [
      <div key='first'>First</div>,
      <div key='second'>Second</div>,
      <div key='third'>Third</div>
    ]
    const { container, rerender, unmount } = render(
      <FullPage scrollLockDuration={250}>{pages}</FullPage>
    )
    const scroller = container.firstElementChild as Element
    const wheel = () => fireEvent.wheel(scroller, { deltaY: 100 })

    try {
      expect(scroller).not.toHaveAttribute('scrollLockDuration')
      wheel()
      act(() => jest.advanceTimersByTime(249))
      wheel()
      expect(scrollTo).toHaveBeenCalledTimes(1)

      act(() => jest.advanceTimersByTime(1))
      rerender(<FullPage scrollLockDuration={0}>{pages}</FullPage>)
      wheel()
      expect(scrollTo).toHaveBeenLastCalledWith(0, 2 * window.innerHeight)

      act(() => jest.advanceTimersByTime(0))
      fireEvent.wheel(scroller, { deltaY: -100 })
      expect(scrollTo).toHaveBeenLastCalledWith(0, window.innerHeight)
    } finally {
      unmount()
      jest.useRealTimers()
      scrollTo.mockRestore()
    }
  })

  it.each([-1, NaN, Infinity, 2147483648])(
    'rejects invalid scroll lock duration %s',
    (scrollLockDuration) => {
      expect(() =>
        renderToString(<FullPage scrollLockDuration={scrollLockDuration} />)
      ).toThrow(RangeError)
    }
  )

  it.each([-1, NaN, Infinity, 2147483648])(
    'rejects invalid scroll duration %s',
    (scrollDuration) => {
      expect(() =>
        renderToString(<FullPage scrollDuration={scrollDuration} />)
      ).toThrow(RangeError)
    }
  )

  it('does not navigate again for a delayed scroll event after a zero lock', () => {
    jest.useFakeTimers()
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { container, unmount } = render(
      <FullPage scrollLockDuration={0}>
        <div>First</div>
        <div>Second</div>
        <div>Third</div>
      </FullPage>
    )

    try {
      fireEvent.wheel(container.firstElementChild as Element, { deltaY: 100 })
      expect(scrollTo).toHaveBeenCalledTimes(1)
      act(() => jest.advanceTimersByTime(0))
      fireEvent.scroll(window)
      expect(scrollTo).toHaveBeenCalledTimes(1)
    } finally {
      unmount()
      jest.useRealTimers()
      scrollTo.mockRestore()
    }
  })

  it('accepts the largest supported scroll lock duration', () => {
    expect(() =>
      renderToString(<FullPage scrollLockDuration={2147483647} />)
    ).not.toThrow()
  })

  it('hydrates server output without a markup mismatch', async () => {
    const element = (
      <FullPage>
        <div>Hydrated content</div>
      </FullPage>
    )
    const container = document.createElement('div')
    container.innerHTML = renderToString(element)
    document.body.appendChild(container)
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    let root: ReturnType<typeof hydrateRoot> | undefined

    try {
      await act(async () => {
        root = hydrateRoot(container, element)
      })

      expect(container.textContent).toBe('Hydrated content')
      expect(consoleError).not.toHaveBeenCalled()
    } finally {
      const hydratedRoot = root
      if (hydratedRoot) {
        await act(async () => {
          hydratedRoot.unmount()
        })
      }
      container.remove()
      consoleError.mockRestore()
    }
  })
})
