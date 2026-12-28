import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import FullPage, { useFullPage, type FullPageNavigationHandle } from '../index'

function Controls() {
  const { next, prev, isFirstPage, isLastPage } = useFullPage()
  return (
    <div>
      <button onClick={prev}>Back</button>
      <button onClick={next}>Next</button>
      <output>{isFirstPage ? 'First' : isLastPage ? 'Last' : 'Middle'}</output>
    </div>
  )
}

describe('loop navigation', () => {
  beforeEach(() => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })
  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('uses the live option and page count without wrapping absolute commands', () => {
    const ref = React.createRef<FullPageNavigationHandle>()
    const view = (loop: boolean, count: number) => (
      <FullPage ref={ref} loop={loop}>
        {Array.from({ length: count }, (_, i) => (
          <div key={i}>{i}</div>
        ))}
      </FullPage>
    )
    const { rerender } = render(view(false, 3))
    const { prev, next, goToPage, getCurrentPage } = ref.current!
    expect(prev()).toBe(false)
    rerender(view(true, 3))
    expect(goToPage(-1)).toBe(false)
    expect(goToPage(3)).toBe(false)
    act(() => {
      expect(prev()).toBe(true)
    })
    expect(getCurrentPage()).toBe(2)
    act(() => {
      expect(next()).toBe(true)
    })
    expect(getCurrentPage()).toBe(0)
    rerender(view(true, 2))
    act(() => {
      expect(prev()).toBe(true)
    })
    expect(getCurrentPage()).toBe(1)
    rerender(view(false, 2))
    expect(next()).toBe(false)
  })

  it('keeps hook boundary flags tied to the committed page', () => {
    render(
      <FullPage loop preservePageChildren>
        <Controls />
        <div>B</div>
        <div>C</div>
      </FullPage>
    )
    fireEvent.click(screen.getByText('Back'))
    expect(screen.getByRole('status')).toHaveTextContent('Last')
    fireEvent.click(screen.getByText('Next'))
    expect(screen.getByRole('status')).toHaveTextContent('First')
  })

  it('honors vetoes and waits for controlled acceptance before committing a wrap', () => {
    const before = jest.fn().mockReturnValueOnce(false)
    const change = jest.fn()
    const after = jest.fn()
    const view = (pageIndex: number) => (
      <FullPage
        loop
        keyboardNavigation
        pageIndex={pageIndex}
        onBeforePageChange={before}
        onPageIndexChange={change}
        onAfterPageChange={after}
      >
        <div>A</div>
        <div>B</div>
        <div>C</div>
      </FullPage>
    )
    const { rerender } = render(view(0))
    const region = screen.getByRole('region')
    region.focus()
    const press = (key: string) => fireEvent.keyDown(region, { key })
    expect(press('Home')).toBe(true)
    expect(press('ArrowUp')).toBe(true)
    expect(change).not.toHaveBeenCalled()
    expect(press('PageUp')).toBe(false)
    const event = { previousIndex: 0, nextIndex: 2, trigger: 'keyboard' }
    expect(change).toHaveBeenCalledWith(2, event)
    expect(after).not.toHaveBeenCalled()
    expect(window.scrollTo).not.toHaveBeenCalled()
    rerender(view(2))
    expect(after).toHaveBeenCalledWith(event)
    expect(press('End')).toBe(true)
    expect(region).toHaveFocus()
  })

  it('wraps once per gesture and respects the input lock', () => {
    jest.useFakeTimers()
    const change = jest.fn()
    render(
      <FullPage loop scrollLockDuration={100} onPageIndexChange={change}>
        <div>A</div>
        <div>B</div>
        <div>C</div>
      </FullPage>
    )
    const target = screen.getByText('A')
    expect(fireEvent.wheel(target, { deltaY: -120 })).toBe(false)
    fireEvent.wheel(target, { deltaY: 120 })
    expect(change).toHaveBeenCalledTimes(1)
    act(() => jest.advanceTimersByTime(100))
    const touch = (clientY: number) => ({ touches: [{ clientX: 0, clientY }] })
    fireEvent.touchStart(target, touch(200))
    fireEvent.touchMove(target, touch(100))
    act(() => jest.advanceTimersByTime(100))
    fireEvent.touchMove(target, touch(50))
    expect(change.mock.calls).toEqual([
      [2, { previousIndex: 0, nextIndex: 2, trigger: 'wheel' }],
      [0, { previousIndex: 2, nextIndex: 0, trigger: 'touch' }]
    ])
  })

  it('keeps flow input native while allowing explicit relative commands', () => {
    const ref = React.createRef<FullPageNavigationHandle>()
    render(
      <FullPage ref={ref} loop responsiveMode='flow' keyboardNavigation>
        <div>A</div>
        <div>B</div>
        <div>C</div>
      </FullPage>
    )
    const region = screen.getByRole('region')
    region.focus()
    expect(fireEvent.keyDown(region, { key: 'ArrowUp' })).toBe(true)
    expect(fireEvent.wheel(region, { deltaY: -120 })).toBe(true)
    expect(ref.current!.getCurrentPage()).toBe(0)
    act(() => {
      expect(ref.current!.prev()).toBe(true)
    })
    expect(ref.current!.getCurrentPage()).toBe(2)
  })

  it.each([0, 1])('leaves navigation inactive with %i pages', (count) => {
    const ref = React.createRef<FullPageNavigationHandle>()
    const change = jest.fn()
    render(
      <FullPage ref={ref} loop keyboardNavigation onPageIndexChange={change}>
        {count === 1 && <div>A</div>}
      </FullPage>
    )
    const region = screen.getByRole('region')
    region.focus()
    expect(ref.current!.prev()).toBe(false)
    expect(ref.current!.next()).toBe(false)
    expect(fireEvent.keyDown(region, { key: 'PageDown' })).toBe(true)
    expect(fireEvent.wheel(region, { deltaY: -90 })).toBe(true)
    expect(change).not.toHaveBeenCalled()
  })
})
