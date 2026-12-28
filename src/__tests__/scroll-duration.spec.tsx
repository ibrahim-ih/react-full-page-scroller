import React, { act } from 'react'
import { fireEvent, render } from '@testing-library/react'
import FullPage, { FullPageHandle, useFullPage } from '../index'

describe('scroll duration', () => {
  let currentScrollY = 0
  let nextFrameId = 0
  let frames: Map<number, FrameRequestCallback>
  let originalInnerHeight: number
  let originalScrollY: PropertyDescriptor | undefined
  let originalRequestAnimationFrame: PropertyDescriptor | undefined
  let originalCancelAnimationFrame: PropertyDescriptor | undefined
  let originalMatchMedia: PropertyDescriptor | undefined

  const runFrame = (time: number): void => {
    const [frameId, callback] = frames.entries().next().value ?? []
    if (frameId === undefined || callback === undefined) {
      throw new Error('No animation frame is pending')
    }
    frames.delete(frameId)
    act(() => callback(time))
  }

  beforeEach(() => {
    currentScrollY = 0
    nextFrameId = 0
    frames = new Map()
    originalInnerHeight = window.innerHeight
    originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY')
    originalRequestAnimationFrame = Object.getOwnPropertyDescriptor(
      window,
      'requestAnimationFrame'
    )
    originalCancelAnimationFrame = Object.getOwnPropertyDescriptor(
      window,
      'cancelAnimationFrame'
    )
    originalMatchMedia = Object.getOwnPropertyDescriptor(window, 'matchMedia')
    window.innerHeight = 600
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      get: () => currentScrollY
    })
    Object.defineProperty(window, 'requestAnimationFrame', {
      configurable: true,
      value: (callback: FrameRequestCallback) => {
        const frameId = ++nextFrameId
        frames.set(frameId, callback)
        return frameId
      }
    })
    Object.defineProperty(window, 'cancelAnimationFrame', {
      configurable: true,
      value: (frameId: number) => frames.delete(frameId)
    })
    jest.spyOn(window.performance, 'now').mockReturnValue(0)
    jest
      .spyOn(window, 'scrollTo')
      .mockImplementation(
        (position: number | ScrollToOptions, top?: number) => {
          currentScrollY =
            typeof position === 'number' ? (top ?? 0) : (position.top ?? 0)
          window.dispatchEvent(new Event('scroll'))
        }
      )
  })

  afterEach(() => {
    jest.restoreAllMocks()
    jest.useRealTimers()
    window.innerHeight = originalInnerHeight
    if (originalScrollY) {
      Object.defineProperty(window, 'scrollY', originalScrollY)
    } else {
      Reflect.deleteProperty(window, 'scrollY')
    }
    if (originalRequestAnimationFrame) {
      Object.defineProperty(
        window,
        'requestAnimationFrame',
        originalRequestAnimationFrame
      )
    } else {
      Reflect.deleteProperty(window, 'requestAnimationFrame')
    }
    if (originalCancelAnimationFrame) {
      Object.defineProperty(
        window,
        'cancelAnimationFrame',
        originalCancelAnimationFrame
      )
    } else {
      Reflect.deleteProperty(window, 'cancelAnimationFrame')
    }
    if (originalMatchMedia) {
      Object.defineProperty(window, 'matchMedia', originalMatchMedia)
    } else {
      Reflect.deleteProperty(window, 'matchMedia')
    }
  })

  it('reports the animated position independently of the committed index', () => {
    const report = jest.fn()
    const ref = React.createRef<FullPageHandle>()
    const { getByText } = render(
      <FullPage ref={ref} scrollDuration={400} onScrollProgress={report}>
        <div>Start</div>
        <div>End</div>
      </FullPage>
    )
    for (const [index, title] of ['Start', 'End'].entries()) {
      jest
        .spyOn(getByText(title), 'getBoundingClientRect')
        .mockImplementation(
          () => new DOMRect(0, index * 600 - currentScrollY, 800, 600)
        )
    }
    act(() => {
      ref.current?.goToPage(1)
    })
    expect(ref.current?.getCurrentPage?.()).toBe(1)
    expect(report.mock.calls).toEqual([[0]])
    runFrame(200)
    runFrame(400)
    expect(report.mock.calls).toEqual([[0], [0.75], [1]])
  })

  it.each([undefined, 0])(
    'completes accepted controlled changes in order with duration %s',
    (duration) => {
      const ref = React.createRef<FullPageHandle>()
      const after = jest.fn()
      const end = jest.fn()
      const pages = (index: number) => (
        <FullPage
          ref={ref}
          scrollDuration={duration}
          pageIndex={index}
          onBeforePageChange={({ nextIndex }) => nextIndex !== 2}
          onAfterPageChange={after}
          onTransitionEnd={end}
        >
          <div>First</div>
          <div>Second</div>
          <div>Third</div>
        </FullPage>
      )
      const { rerender, getByText } = render(pages(0))
      fireEvent.transitionEnd(getByText('First'))
      expect(ref.current?.goToPage(0)).toBe(false)
      expect(ref.current?.goToPage(2)).toBe(false)
      expect(ref.current?.goToPage(1)).toBe(true)
      expect(end).not.toHaveBeenCalled()
      rerender(pages(1))
      expect(end).toHaveBeenCalledTimes(1)
      expect(end.mock.calls[0][0]).toBe(after.mock.calls[0][0])
      expect(end.mock.invocationCallOrder[0]).toBeGreaterThan(
        after.mock.invocationCallOrder[0]
      )
      expect(end).toHaveBeenCalledWith({
        previousIndex: 0,
        nextIndex: 1,
        trigger: 'imperative'
      })
    }
  )

  it('reports animation progress independently of the input lock and clears on interruption', () => {
    function Status() {
      const { isTransitioning, pageIndex } = useFullPage()
      return (
        <output>
          {pageIndex}:{isTransitioning ? 'moving' : 'idle'}
        </output>
      )
    }
    const ref = React.createRef<FullPageHandle>()
    const pages = (duration: number) => (
      <FullPage ref={ref} scrollDuration={duration} scrollLockDuration={5000}>
        <div>
          <Status />
        </div>
        <div>B</div>
        <div>C</div>
      </FullPage>
    )
    const { getByRole, rerender } = render(pages(200))
    const status = getByRole('status')
    expect(status).toHaveTextContent('0:idle')
    act(() => {
      ref.current?.goToPage(1)
    })
    expect(status).toHaveTextContent('1:moving')
    runFrame(200)
    expect(status).toHaveTextContent('1:idle')
    act(() => {
      ref.current?.goToPage(2)
    })
    expect(status).toHaveTextContent('2:moving')
    rerender(pages(0))
    act(() => {
      ref.current?.goToPage(0)
    })
    expect(status).toHaveTextContent('0:idle')
    expect(frames.size).toBe(0)
  })

  it('samples the curve selected at navigation start and pins both endpoints', () => {
    const ref = React.createRef<FullPageHandle>()
    const easeIn = jest.fn((t: number) => t * t)
    const linear = jest.fn((t: number) => t)
    const end = jest.fn()
    const view = (curve: (t: number) => number) => (
      <FullPage
        ref={ref}
        scrollDuration={200}
        scrollEasing={curve}
        onTransitionEnd={end}
      >
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )
    const { container, rerender } = render(view(easeIn))
    jest
      .spyOn(container.firstElementChild!, 'getBoundingClientRect')
      .mockImplementation(() => new DOMRect(0, -currentScrollY, 0, 1200))
    act(() => {
      ref.current!.goToPage(1)
    })
    rerender(view(linear))
    runFrame(-1)
    expect(currentScrollY).toBe(0)
    runFrame(100)
    expect(currentScrollY).toBe(150)
    runFrame(210)
    expect(currentScrollY).toBe(600)
    expect(easeIn.mock.calls).toEqual([[0.5]])
    expect(linear).not.toHaveBeenCalled()
    expect(end).toHaveBeenCalledTimes(1)
    act(() => {
      ref.current!.goToPage(0)
    })
    runFrame(100)
    expect(currentScrollY).toBe(300)
    runFrame(200)
    expect(currentScrollY).toBe(0)
    expect(linear.mock.calls).toEqual([[0.5]])
    expect(end).toHaveBeenCalledTimes(2)
  })

  it('clamps overshoot and recovers from invalid samples without losing completion', () => {
    const ref = React.createRef<FullPageHandle>()
    const end = jest.fn()
    const curve = jest
      .fn()
      .mockReturnValueOnce(-1)
      .mockReturnValueOnce(2)
      .mockReturnValueOnce(NaN)
      .mockImplementationOnce(() => {
        throw new Error('bad sample')
      })
      .mockReturnValueOnce(0.9)
    render(
      <FullPage
        ref={ref}
        scrollDuration={800}
        scrollEasing={curve}
        onTransitionEnd={end}
      >
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )
    act(() => {
      ref.current!.goToPage(1)
    })
    runFrame(100)
    expect(currentScrollY).toBe(0)
    runFrame(200)
    expect(currentScrollY).toBe(600)
    expect(end).not.toHaveBeenCalled()
    runFrame(400)
    expect(currentScrollY).toBe(450)
    runFrame(600)
    expect(currentScrollY).toBe(562.5)
    runFrame(700)
    expect(currentScrollY).toBe(540)
    runFrame(800)
    expect(currentScrollY).toBe(600)
    expect(end).toHaveBeenCalledTimes(1)
    expect(frames.size).toBe(0)
  })

  it('animates for the configured duration with instant scroll steps', () => {
    const end = jest.fn()
    const ref = React.createRef<FullPageHandle>()
    const scrollTo = jest.spyOn(window, 'scrollTo')
    const { unmount } = render(
      <FullPage onTransitionEnd={end} ref={ref} scrollDuration={200}>
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )

    act(() => {
      ref.current?.goToPage(1)
    })
    expect(frames.size).toBe(1)

    runFrame(100)
    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 0,
      top: 450,
      behavior: 'instant'
    })
    expect(frames.size).toBe(1)

    expect(end).not.toHaveBeenCalled()
    runFrame(200)
    expect(end).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 0,
      top: 600,
      behavior: 'instant'
    })
    expect(frames.size).toBe(0)

    unmount()
  })

  it('cancels an active transition when a new page is requested', () => {
    const end = jest.fn()
    const ref = React.createRef<FullPageHandle>()
    const cancelAnimationFrame = jest.spyOn(window, 'cancelAnimationFrame')
    const { container, unmount } = render(
      <FullPage onTransitionEnd={end} ref={ref} scrollDuration={200}>
        <div>First</div>
        <div>Second</div>
        <div>Third</div>
      </FullPage>
    )
    const scroller = container.firstElementChild as HTMLElement
    jest
      .spyOn(scroller, 'getBoundingClientRect')
      .mockImplementation(() => new DOMRect(0, -currentScrollY, 0, 1800))

    act(() => {
      ref.current?.goToPage(1)
    })
    runFrame(50)
    const interruptedFrame = [...frames.keys()][0]

    act(() => {
      ref.current?.goToPage(2)
    })

    expect(cancelAnimationFrame).toHaveBeenCalledWith(interruptedFrame)
    expect(frames.size).toBe(1)
    runFrame(100)
    expect(currentScrollY).toBe(965.625)
    expect(ref.current?.goToPage(2)).toBe(false)

    expect(end).not.toHaveBeenCalled()
    runFrame(200)
    expect(end).toHaveBeenCalledTimes(1)
    expect(end).toHaveBeenCalledWith({
      previousIndex: 1,
      nextIndex: 2,
      trigger: 'imperative'
    })
    unmount()
  })

  it('keeps input locking independent from animation duration', () => {
    jest.useFakeTimers()
    const ref = React.createRef<FullPageHandle>()
    const onPageIndexChange = jest.fn()
    const cancelAnimationFrame = jest.spyOn(window, 'cancelAnimationFrame')
    const { container, unmount } = render(
      <FullPage
        ref={ref}
        scrollDuration={2000}
        scrollLockDuration={0}
        onPageIndexChange={onPageIndexChange}
      >
        <div>First</div>
        <div>Second</div>
        <div>Third</div>
      </FullPage>
    )
    const scroller = container.firstElementChild as HTMLElement

    fireEvent.wheel(scroller, { deltaY: 100 })
    expect(onPageIndexChange).toHaveBeenCalledTimes(1)
    act(() => jest.advanceTimersByTime(0))
    fireEvent.wheel(scroller, { deltaY: 100 })

    expect(onPageIndexChange).toHaveBeenCalledTimes(2)
    expect(onPageIndexChange).toHaveBeenLastCalledWith(
      2,
      expect.objectContaining({ previousIndex: 1, nextIndex: 2 })
    )
    expect(cancelAnimationFrame).toHaveBeenCalled()

    unmount()
  })

  it('uses an immediate scroll when duration is zero', () => {
    const ref = React.createRef<FullPageHandle>()
    const scrollTo = jest.spyOn(window, 'scrollTo')
    const { unmount } = render(
      <FullPage ref={ref} scrollDuration={0}>
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )

    act(() => {
      ref.current?.goToPage(1)
    })

    expect(scrollTo).toHaveBeenCalledWith({
      left: 0,
      top: 600,
      behavior: 'instant'
    })
    expect(frames.size).toBe(0)

    unmount()
  })

  it('lets reduced motion override a configured duration', () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: true })
    })
    const curve = jest.fn()
    const end = jest.fn()
    const ref = React.createRef<FullPageHandle>()
    const scrollTo = jest.spyOn(window, 'scrollTo')
    const { unmount } = render(
      <FullPage
        onTransitionEnd={end}
        ref={ref}
        scrollDuration={200}
        scrollEasing={curve}
        respectReducedMotion
      >
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )

    act(() => {
      ref.current?.goToPage(1)
    })

    expect(scrollTo).toHaveBeenCalledWith({
      left: 0,
      top: 600,
      behavior: 'instant'
    })
    expect(frames.size).toBe(0)
    expect(curve).not.toHaveBeenCalled()

    expect(end).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('cancels pending animation frames when unmounted', () => {
    const end = jest.fn()
    const ref = React.createRef<FullPageHandle>()
    const cancelAnimationFrame = jest.spyOn(window, 'cancelAnimationFrame')
    const { unmount } = render(
      <FullPage onTransitionEnd={end} ref={ref} scrollDuration={200}>
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )

    act(() => {
      ref.current?.goToPage(1)
    })
    const pendingFrame = [...frames.keys()][0]

    unmount()
    expect(end).not.toHaveBeenCalled()

    expect(cancelAnimationFrame).toHaveBeenCalledWith(pendingFrame)
    expect(frames.size).toBe(0)
  })
})
