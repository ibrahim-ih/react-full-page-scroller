import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import FullPage from '../index'

describe('onScrollProgress', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('uses the first and last page offsets in flow, clamps overscroll and skips duplicates', () => {
    const position = jest.spyOn(window, 'scrollY', 'get').mockReturnValue(0)
    const report = jest.fn()
    const { unmount } = render(
      <FullPage
        responsiveMode='flow'
        keyboardNavigation
        onScrollProgress={report}
      >
        <div>One</div>
        <div>Two</div>
        <div>Three</div>
      </FullPage>
    )
    const region = screen.getByRole('region')
    ;[150, 350, 1150].forEach((start, i) => {
      jest
        .spyOn(region.children[i], 'getBoundingClientRect')
        .mockImplementation(
          () => new DOMRect(0, start - window.scrollY, 400, 200)
        )
    })
    for (const offset of [50, 150, 350, 350, 650, 1150, 1300, 650]) {
      position.mockReturnValue(offset)
      fireEvent.scroll(window)
    }
    expect(report.mock.calls).toEqual([[0], [0.2], [0.5], [1], [0.5]])
    unmount()
    position.mockReturnValue(0)
    fireEvent.scroll(window)
    expect(report).toHaveBeenCalledTimes(5)
  })

  it('reports zero for empty, single and unmeasurable page ranges', () => {
    const report = jest.fn()
    const view = (count: number) => (
      <FullPage scrollContainer onScrollProgress={report}>
        {Array.from({ length: count }, (_, i) => (
          <div key={i}>{i}</div>
        ))}
      </FullPage>
    )
    const { rerender } = render(view(0))
    rerender(view(1))
    rerender(view(2))
    expect(report.mock.calls).toEqual([[0]])
  })

  it('measures on subscription, resize and page count changes without extra reads while disabled', () => {
    const report = jest.fn()
    const view = (enabled: boolean, extra = false) => (
      <FullPage
        keyboardNavigation
        scrollContainer
        onScrollProgress={enabled ? report : undefined}
      >
        <div>One</div>
        <div>Two</div>
        {extra && <div>Three</div>}
      </FullPage>
    )
    const { rerender } = render(view(false))
    const viewport = screen.getByRole('region')
    viewport.scrollTop = 100
    const end = jest
      .spyOn(viewport.children[1] as HTMLElement, 'offsetTop', 'get')
      .mockReturnValue(400)
    fireEvent.resize(window)
    expect(end).not.toHaveBeenCalled()
    rerender(view(true))
    end.mockReturnValue(200)
    fireEvent.resize(window)
    rerender(view(false))
    const reads = end.mock.calls.length
    fireEvent.resize(window)
    expect(end).toHaveBeenCalledTimes(reads)
    rerender(view(true))
    rerender(view(true, true))
    expect(report.mock.calls).toEqual([[0.25], [0.5], [0.5], [0]])
  })
})
