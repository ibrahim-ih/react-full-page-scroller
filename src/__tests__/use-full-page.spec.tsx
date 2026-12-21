import React from 'react'
import { renderToString } from 'react-dom/server'
import { fireEvent, render, screen } from '@testing-library/react'
import FullPage, {
  useFullPage,
  type FullPageNavigationHandle,
  type UseFullPageResult
} from '../index'

function Controls({ name = 'page' }: { name?: string }) {
  const {
    pageIndex,
    totalPages,
    isFirstPage,
    isLastPage,
    next,
    prev,
    goToPage
  } = useFullPage()
  return (
    <div>
      <output aria-label={name}>
        {pageIndex + 1}/{totalPages}
      </output>
      <button disabled={isFirstPage} onClick={prev}>
        Back
      </button>
      <button disabled={isLastPage} onClick={next}>
        Next
      </button>
      <button onClick={() => goToPage(0)}>Start</button>
    </div>
  )
}

describe('useFullPage', () => {
  beforeEach(() => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('explains how to fix a missing provider', () => {
    expect(() => renderToString(<Controls />)).toThrow(
      'useFullPage must be used inside <FullPage>'
    )
  })

  it('shares stable commands with the ref and tracks page changes from other inputs', () => {
    const ref = React.createRef<FullPageNavigationHandle>()
    const observe = jest.fn((value: UseFullPageResult) => value)
    function Probe() {
      observe(useFullPage())
      return <Controls />
    }
    const { container } = render(
      <React.StrictMode>
        <FullPage ref={ref} preservePageChildren accessibleNavigation>
          <Probe />
          <div>B</div>
          <div>C</div>
        </FullPage>
      </React.StrictMode>
    )
    const initial = observe.mock.calls[0][0]
    expect(initial.next).toBe(ref.current?.next)
    expect(initial.prev).toBe(ref.current?.prev)
    expect(initial.goToPage).toBe(ref.current?.goToPage)
    expect(screen.getByText('Back')).toBeDisabled()
    fireEvent.wheel(container.firstElementChild!, { deltaY: 100 })
    expect(screen.getByRole('status')).toHaveTextContent('2/3')
    fireEvent.click(screen.getByText('Next'))
    expect(screen.getByRole('status')).toHaveTextContent('3/3')
    expect(screen.getByText('Next')).toBeDisabled()
    fireEvent.click(screen.getByText('Back'))
    expect(screen.getByRole('status')).toHaveTextContent('2/3')
    fireEvent.click(screen.getByText('Start'))
    expect(screen.getByRole('status')).toHaveTextContent('1/3')
    expect(
      observe.mock.calls.every(
        ([value]) => value.next === initial.next && !value.isTransitioning
      )
    ).toBe(true)
  })

  it('waits for controlled commits, respects vetoes and follows dynamic counts', () => {
    const change = jest.fn()
    const pages = (pageIndex: number, count: number) => (
      <FullPage
        pageIndex={pageIndex}
        onPageIndexChange={change}
        onBeforePageChange={({ nextIndex }) => nextIndex !== 2}
      >
        <section>
          <Controls />
        </section>
        {count > 1 && <div>B</div>}
        {count > 2 && <div>C</div>}
      </FullPage>
    )
    const { rerender } = render(pages(0, 3))
    fireEvent.click(screen.getByText('Next'))
    expect(change).toHaveBeenCalledWith(1, {
      previousIndex: 0,
      nextIndex: 1,
      trigger: 'imperative'
    })
    expect(screen.getByRole('status')).toHaveTextContent('1/3')
    rerender(pages(1, 3))
    fireEvent.click(screen.getByText('Next'))
    expect(change).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent('2/3')
    rerender(pages(1, 2))
    expect(screen.getByText('Next')).toBeDisabled()
    rerender(pages(0, 1))
    expect(screen.getByRole('status')).toHaveTextContent('1/1')
    expect(screen.getByText('Next')).toBeDisabled()
    expect(screen.getByText('Back')).toBeDisabled()
  })

  it('selects the nearest provider and keeps nested state independent', () => {
    render(
      <FullPage automaticScrolling={false}>
        <section>
          <Controls name='outer' />
          <FullPage automaticScrolling={false}>
            <div>
              <Controls name='inner' />
            </div>
            <div>B</div>
          </FullPage>
        </section>
      </FullPage>
    )
    fireEvent.click(screen.getAllByText('Next')[1])
    expect(screen.getByRole('status', { name: 'outer' })).toHaveTextContent(
      '1/1'
    )
    expect(screen.getByRole('status', { name: 'inner' })).toHaveTextContent(
      '2/2'
    )
  })

  it('does not republish a context value for pixel changes on the same page', () => {
    const observe = jest.fn()
    function Probe() {
      observe(useFullPage())
      return null
    }
    const { container } = render(
      <FullPage automaticScrolling={false}>
        <section>
          <Probe />
        </section>
        <div>B</div>
      </FullPage>
    )
    const y = jest.spyOn(window, 'scrollY', 'get').mockReturnValue(10)
    jest
      .spyOn(container.firstElementChild!, 'getBoundingClientRect')
      .mockImplementation(() => new DOMRect(0, -window.scrollY, 400, 1200))
    jest
      .spyOn(document.body, 'getBoundingClientRect')
      .mockImplementation(() => new DOMRect(0, -window.scrollY, 400, 1200))
    observe.mockClear()
    fireEvent.scroll(window)
    expect(observe).not.toHaveBeenCalled()
    y.mockReturnValue(window.innerHeight)
    fireEvent.scroll(window)
    expect(observe).toHaveBeenCalledWith(
      expect.objectContaining({ pageIndex: 1 })
    )
  })

  it('rejects retained commands after unmount', () => {
    const observe = jest.fn()
    function Probe() {
      observe(useFullPage())
      return null
    }
    const { unmount } = render(
      <FullPage>
        <div>
          <Probe />
        </div>
        <div>B</div>
      </FullPage>
    )
    const handle: UseFullPageResult = observe.mock.calls[0][0]
    unmount()
    expect(handle.next()).toBe(false)
    expect(handle.goToPage(1)).toBe(false)
  })
})
