import React, { act } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import FullPage from '../index'

describe('resize alignment', () => {
  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('only realigns when enabled and the viewport height changes', () => {
    jest.useFakeTimers()
    let height = 720
    let scrollY = 0
    jest.spyOn(window, 'innerHeight', 'get').mockImplementation(() => height)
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
    const pages = (realignOnResize: boolean) => (
      <FullPage accessibleNavigation realignOnResize={realignOnResize}>
        <div>First</div>
        <div>Second</div>
        <div>Third</div>
      </FullPage>
    )
    const { container, rerender, unmount } = render(pages(false))
    const scroller = container.firstElementChild as Element
    fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }))
    act(() => jest.runOnlyPendingTimers())
    scrollTo.mockClear()

    height = 650
    fireEvent(window, new Event('resize'))
    expect(scrollTo).not.toHaveBeenCalled()
    rerender(pages(true))
    fireEvent(window, new Event('resize'))
    expect(scrollTo).not.toHaveBeenCalled()

    height = 500
    fireEvent(window, new Event('resize'))
    expect(scrollTo).toHaveBeenCalledWith({
      left: 0,
      top: 500,
      behavior: 'instant'
    })
    fireEvent.scroll(window)
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(
      screen.getByRole('button', { name: 'Go to page 2' })
    ).toHaveAttribute('aria-current', 'page')

    fireEvent.wheel(scroller, { deltaY: 100 })
    expect(scrollTo).toHaveBeenLastCalledWith(0, 1000)
    unmount()
    scrollTo.mockClear()
    height = 400
    fireEvent(window, new Event('resize'))
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('preserves the scroller offset in keyboard mode', () => {
    let height = 720
    let scrollY = 0
    jest.spyOn(window, 'innerHeight', 'get').mockImplementation(() => height)
    jest.spyOn(window, 'scrollY', 'get').mockImplementation(() => scrollY)
    const scrollTo = jest
      .spyOn(window, 'scrollTo')
      .mockImplementation(
        (xOrOptions: number | ScrollToOptions, y?: number) => {
          scrollY =
            typeof xOrOptions === 'number' ? (y ?? 0) : (xOrOptions.top ?? 0)
        }
      )
    render(
      <FullPage keyboardNavigation accessibleNavigation realignOnResize>
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )
    const scroller = screen.getByRole('region', {
      name: 'Full page navigation'
    })
    jest
      .spyOn(scroller, 'getBoundingClientRect')
      .mockImplementation(() => new DOMRect(0, 120 - scrollY, 1024, 1500))
    fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }))
    height = 500
    fireEvent(window, new Event('resize'))

    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 0,
      top: 620,
      behavior: 'instant'
    })
    fireEvent.scroll(window)
    expect(
      screen.getByRole('button', { name: 'Go to page 2' })
    ).toHaveAttribute('aria-current', 'page')
  })
})
