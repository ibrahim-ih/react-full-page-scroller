import React from 'react'
import { act, fireEvent, render } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import FullPage, { type FullPageProps } from '../index'

function pages(props: Partial<FullPageProps>) {
  return (
    <FullPage {...props}>
      <div>First</div>
      <div>Second</div>
      <div>Third</div>
    </FullPage>
  )
}

describe('scroll sensitivity', () => {
  beforeEach(() => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it.each([false, true])(
    'only checks overflow styles when nested content has room to scroll (horizontal: %s)',
    (horizontal) => {
      const change = jest.fn()
      const { getByText, getByRole } = render(
        <FullPage
          horizontal={horizontal}
          keyboardNavigation
          onPageIndexChange={change}
        >
          <div>
            <div style={{ overflow: 'auto' }}>
              <span>Target</span>
            </div>
          </div>
          <div>Second</div>
        </FullPage>
      )
      const region = getByRole('region')
      region.scrollTo = jest.fn()
      const target = getByText('Target')
      const nested = target.parentElement!
      let offset = 0
      Object.defineProperties(nested, {
        [horizontal ? 'clientWidth' : 'clientHeight']: { value: 100 },
        [horizontal ? 'scrollWidth' : 'scrollHeight']: { value: 300 },
        [horizontal ? 'scrollLeft' : 'scrollTop']: { get: () => offset }
      })
      nested.style[horizontal ? 'overflowX' : 'overflowY'] = 'auto'
      const styles = jest.spyOn(window, 'getComputedStyle')
      const wheel = () =>
        fireEvent.wheel(target, horizontal ? { deltaX: 100 } : { deltaY: 100 })
      expect(wheel()).toBe(true)
      expect(styles.mock.calls.map(([el]) => el)).toEqual([nested])
      expect(change).not.toHaveBeenCalled()
      styles.mockClear()
      offset = 200
      expect(wheel()).toBe(false)
      expect(styles).not.toHaveBeenCalled()
      expect(change).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ trigger: 'wheel' })
      )
    }
  )

  it('keeps wheel input independent of a handled touch after the lock expires', () => {
    jest.useFakeTimers()
    try {
      const change = jest.fn()
      const { getByText } = render(
        pages({ scrollLockDuration: 0, onPageIndexChange: change })
      )
      const target = getByText('First')
      const point = (clientY: number) => ({
        touches: [{ clientX: 0, clientY }]
      })
      fireEvent.touchStart(target, point(100))
      fireEvent.touchMove(target, point(80))
      act(() => jest.runOnlyPendingTimers())
      fireEvent.touchMove(target, point(60))
      expect(change).toHaveBeenCalledTimes(1)
      fireEvent.wheel(target, { deltaY: 1 })
      expect(change).toHaveBeenLastCalledWith(
        2,
        expect.objectContaining({ trigger: 'wheel' })
      )
    } finally {
      jest.useRealTimers()
    }
  })

  it.each([-1, NaN, Infinity])('rejects invalid thresholds of %s', (value) => {
    expect(() => renderToString(pages({ wheelThreshold: value }))).toThrow(
      RangeError
    )
    expect(() => renderToString(pages({ touchThreshold: value }))).toThrow(
      RangeError
    )
  })

  it.each([
    [0, 8, 8],
    [1, 32, 2],
    [2, window.innerHeight, 1]
  ])(
    'checks each wheel event independently in delta mode %i',
    (deltaMode, wheelThreshold, limit) => {
      const before = jest.fn()
      const { getByText } = render(
        pages({ wheelThreshold, onBeforePageChange: before })
      )
      const target = getByText('First')
      const wheel = (deltaY: number) =>
        fireEvent.wheel(target, { deltaY, deltaMode })
      expect(wheel(-limit / 2)).toBe(true)
      expect(wheel(limit / 2)).toBe(false)
      expect(wheel(limit / 2)).toBe(false)
      expect(before).not.toHaveBeenCalled()
      expect(wheel(limit)).toBe(false)
      expect(before).toHaveBeenCalledTimes(1)
      expect(before).toHaveBeenCalledWith({
        previousIndex: 0,
        nextIndex: 1,
        trigger: 'wheel'
      })
    }
  )

  it('updates the threshold and preserves native gestures and vetoes', () => {
    const before = jest.fn(() => false)
    const props = { initialPageIndex: 1, onBeforePageChange: before }
    const { getByText, rerender } = render(
      pages({ ...props, wheelThreshold: 5 })
    )
    const target = getByText('Second')
    expect(fireEvent.wheel(target, { deltaY: -1, ctrlKey: true })).toBe(true)
    expect(fireEvent.wheel(target, { deltaY: -1, deltaX: 3 })).toBe(true)
    expect(fireEvent.wheel(target, { deltaY: -1 })).toBe(false)
    expect(before).not.toHaveBeenCalled()
    rerender(pages(props))
    expect(fireEvent.wheel(target, { deltaY: -0.5 })).toBe(true)
    expect(before).toHaveBeenCalledWith({
      previousIndex: 1,
      nextIndex: 0,
      trigger: 'wheel'
    })
  })

  it.each([
    [undefined, 10],
    [24, 24],
    [0, 1]
  ])(
    'measures touch displacement from the start with threshold %s',
    (touchThreshold, distance) => {
      const change = jest.fn()
      const { getByText } = render(
        pages({ touchThreshold, onPageIndexChange: change })
      )
      const target = getByText('First')
      const point = (dy: number) => ({
        touches: [{ clientX: 10, clientY: 100 - dy }]
      })
      fireEvent.touchStart(target, point(0))
      expect(fireEvent.touchMove(target, point(-1))).toBe(true)
      expect(fireEvent.touchMove(target, point(distance - 1))).toBe(
        distance === 1
      )
      expect(change).not.toHaveBeenCalled()
      expect(fireEvent.touchMove(target, point(distance))).toBe(false)
      fireEvent.touchMove(target, point(distance + 10))
      expect(change).toHaveBeenCalledTimes(1)
      expect(change).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ trigger: 'touch' })
      )
    }
  )
})
