import React from 'react'
import { act, render } from '@testing-library/react'
import FullPage, { type FullPageNavigationHandle } from '../index'

describe('imperative navigation', () => {
  beforeEach(() => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('moves one page at a time and rejects both ends without wrapping or notifying', () => {
    const ref = React.createRef<FullPageNavigationHandle>()
    const before = jest.fn()
    const after = jest.fn()
    const change = jest.fn()
    render(
      <FullPage
        ref={ref}
        initialPageIndex={1}
        onBeforePageChange={before}
        onPageIndexChange={change}
        onAfterPageChange={after}
      >
        <div>A</div>
        <div>B</div>
        <div>C</div>
      </FullPage>
    )
    const { getCurrentPage, getTotalPages, next, prev, goToPage } = ref.current!
    expect(getTotalPages()).toBe(3)
    expect(getCurrentPage()).toBe(1)
    act(() => {
      expect(next()).toBe(true)
    })
    expect(getCurrentPage()).toBe(2)
    expect(next()).toBe(false)
    act(() => {
      expect(goToPage(1)).toBe(true)
    })
    act(() => {
      expect(prev()).toBe(true)
    })
    expect(getCurrentPage()).toBe(0)
    expect(prev()).toBe(false)
    const events = [
      { previousIndex: 1, nextIndex: 2, trigger: 'imperative' },
      { previousIndex: 2, nextIndex: 1, trigger: 'imperative' },
      { previousIndex: 1, nextIndex: 0, trigger: 'imperative' }
    ]
    expect(before.mock.calls).toEqual(events.map((event) => [event]))
    expect(change.mock.calls).toEqual(
      events.map((event) => [event.nextIndex, event])
    )
    expect(after.mock.calls).toEqual(before.mock.calls)
  })

  it('uses the committed controlled index until the parent accepts a request', () => {
    const ref = React.createRef<FullPageNavigationHandle>()
    const change = jest.fn()
    const after = jest.fn()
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
    const handle = ref.current!
    expect(handle.next()).toBe(true)
    expect(handle.next()).toBe(true)
    expect(handle.prev()).toBe(false)
    expect(change.mock.calls.map(([index]) => index)).toEqual([1, 1])
    expect(handle.getCurrentPage()).toBe(0)
    expect(after).not.toHaveBeenCalled()
    expect(window.scrollTo).not.toHaveBeenCalled()
    rerender(pages(1))
    expect(handle.getCurrentPage()).toBe(1)
    expect(after).toHaveBeenCalledWith({
      previousIndex: 0,
      nextIndex: 1,
      trigger: 'imperative'
    })
    expect(handle.prev()).toBe(true)
    rerender(pages(0))
    expect(handle.getCurrentPage()).toBe(0)
    expect(change).toHaveBeenCalledTimes(3)
  })

  it('honors vetoes and prevents recursive controlled navigation', () => {
    const ref = React.createRef<FullPageNavigationHandle>()
    const before = jest.fn(({ nextIndex }) => nextIndex !== 0)
    const change = jest.fn(() => {
      expect(ref.current?.next()).toBe(false)
      expect(ref.current?.prev()).toBe(false)
    })
    render(
      <FullPage
        ref={ref}
        pageIndex={1}
        onBeforePageChange={before}
        onPageIndexChange={change}
      >
        <div>A</div>
        <div>B</div>
        <div>C</div>
      </FullPage>
    )
    expect(window.scrollTo).toHaveBeenCalledWith(0, window.innerHeight)
    jest.mocked(window.scrollTo).mockClear()
    expect(ref.current?.prev()).toBe(false)
    expect(ref.current?.next()).toBe(true)
    expect(before).toHaveBeenCalledTimes(2)
    expect(change).toHaveBeenCalledTimes(1)
    expect(window.scrollTo).not.toHaveBeenCalled()
  })

  it('reads live counts and stays safe when empty or detached', () => {
    const ref = React.createRef<FullPageNavigationHandle>()
    const pages = (names: string[]) => (
      <React.StrictMode>
        <FullPage
          ref={ref}
          pageNav={names.map((title) => ({ title }))}
          preserveActivePage
        >
          {null}
          {false}
          {names.map((name) => (
            <div key={name}>{name}</div>
          ))}
        </FullPage>
      </React.StrictMode>
    )
    const { rerender, unmount } = render(pages([]))
    const handle = ref.current!
    const expectEmpty = () => {
      expect(handle.getTotalPages()).toBe(0)
      expect(handle.getCurrentPage()).toBe(-1)
      expect(handle.next()).toBe(false)
      expect(handle.prev()).toBe(false)
      expect(handle.goToPage(0)).toBe(false)
    }
    expectEmpty()
    rerender(pages(['A', 'B']))
    expect(ref.current).toBe(handle)
    expect(handle.getTotalPages()).toBe(2)
    expect(handle.getCurrentPage()).toBe(0)
    rerender(pages(['C', 'A', 'B']))
    expect(handle.getCurrentPage()).toBe(1)
    expect(handle.getTotalPages()).toBe(3)
    rerender(pages(['A']))
    expect(handle.getCurrentPage()).toBe(0)
    expect(handle.next()).toBe(false)
    expect(handle.prev()).toBe(false)
    rerender(pages([]))
    expectEmpty()
    unmount()
    expect(ref.current).toBeNull()
    expectEmpty()
  })
})
