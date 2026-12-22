import React from 'react'
import { fireEvent, render } from '@testing-library/react'
import FullPage, { type FullPageHandle } from '../index'

describe('public navigation contract', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it.each(['flow', 'fullpage'] as const)(
    'tracks uneven page offsets in %s without moving the viewport',
    (responsiveMode) => {
      const scroll = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
      const y = jest.spyOn(window, 'scrollY', 'get').mockReturnValue(0)
      const change = jest.fn((index: number) => [window.scrollY, index])
      const { container } = render(
        <FullPage
          responsiveMode={responsiveMode}
          automaticScrolling={false}
          onPageIndexChange={change}
          showPageIndicators={false}
        >
          <div>A</div>
          <div>B</div>
          <div>C</div>
        </FullPage>
      )
      const pages = container.firstElementChild!.children
      const offsets = [50, 450, 1250]
      offsets.forEach((top, index) => {
        jest
          .spyOn(pages[index], 'getBoundingClientRect')
          .mockImplementation(
            () => new DOMRect(0, top - window.scrollY, 500, 400)
          )
      })
      for (const top of [0, 249, 250, 450, 849, 850, 1250, 2000, 850, 249, 0]) {
        y.mockReturnValue(top)
        fireEvent.scroll(window)
      }
      expect(change.mock.results.map(({ value }) => value)).toEqual(
        responsiveMode === 'flow'
          ? [
              [450, 1],
              [1250, 2],
              [850, 1],
              [249, 0]
            ]
          : [
              [250, 1],
              [850, 2],
              [249, 0]
            ]
      )
      expect(scroll).not.toHaveBeenCalled()
    }
  )

  it('does not realign a native scroll when its controlled update arrives', () => {
    const scroll = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const y = jest.spyOn(window, 'scrollY', 'get').mockReturnValue(0)
    const after = jest.fn()
    const change = jest.fn()
    const pages = (index: number) => (
      <FullPage
        pageIndex={index}
        automaticScrolling={false}
        onPageIndexChange={change}
        onAfterPageChange={after}
      >
        <div>A</div>
        <div>B</div>
      </FullPage>
    )
    const { container, rerender } = render(pages(0))
    jest
      .spyOn(container.firstElementChild!, 'getBoundingClientRect')
      .mockImplementation(
        () => new DOMRect(0, -window.scrollY, 500, 2 * window.innerHeight)
      )
    y.mockReturnValue(window.innerHeight * 0.75)
    fireEvent.scroll(window)
    expect(change).toHaveBeenCalledWith(1, {
      previousIndex: 0,
      nextIndex: 1,
      trigger: 'scroll'
    })
    expect(after).not.toHaveBeenCalled()
    rerender(pages(1))
    expect(after).toHaveBeenCalledWith(change.mock.calls[0][1])
    expect(change).toHaveBeenCalledTimes(1)
    expect(scroll).not.toHaveBeenCalled()
  })

  it('keeps the original request when a later target is vetoed', () => {
    const scroll = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const ref = React.createRef<FullPageHandle>()
    const after = jest.fn()
    const change = jest.fn()
    const pages = (index: number) => (
      <FullPage
        ref={ref}
        pageIndex={index}
        onPageIndexChange={change}
        onBeforePageChange={({ nextIndex }) => nextIndex !== 2}
        onAfterPageChange={after}
      >
        <div>A</div>
        <div>B</div>
        <div>C</div>
      </FullPage>
    )
    const { rerender } = render(pages(0))
    expect(ref.current?.goToPage(1)).toBe(true)
    expect(ref.current?.goToPage(2)).toBe(false)
    expect(change).toHaveBeenCalledTimes(1)
    expect(scroll).not.toHaveBeenCalled()
    rerender(pages(1))
    expect(after).toHaveBeenCalledTimes(1)
    expect(after.mock.calls[0][0]).toBe(change.mock.calls[0][1])
    expect(scroll).toHaveBeenCalledWith(0, window.innerHeight)
  })

  it('releases the reentry guard if the controlled callback throws', () => {
    const ref = React.createRef<FullPageHandle>()
    const change = jest.fn().mockImplementationOnce(() => {
      throw new Error('Rejected')
    })
    render(
      <FullPage ref={ref} pageIndex={0} onPageIndexChange={change}>
        <div>A</div>
        <div>B</div>
      </FullPage>
    )
    expect(() => ref.current?.goToPage(1)).toThrow('Rejected')
    expect(ref.current?.goToPage(1)).toBe(true)
    expect(change).toHaveBeenCalledTimes(2)
  })
})
