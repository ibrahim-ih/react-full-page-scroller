import React, { act } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import FullPage, { type FullPageHandle, type FullPageProps } from '../index'

describe('page focus and announcements', () => {
  beforeEach(() => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  function pages(props: FullPageProps, ref?: React.Ref<FullPageHandle>) {
    return (
      <FullPage accessibleNavigation {...props} ref={ref}>
        <section>First</section>
        <section>Second</section>
      </FullPage>
    )
  }

  it('keeps the default markup unchanged and the server status empty', () => {
    const getPageLabel = jest.fn()
    const html = renderToString(pages({ getPageLabel }))
    expect(html).not.toContain('role="status"')
    expect(html).not.toContain('role="group"')
    expect(getPageLabel).not.toHaveBeenCalled()
    const initial = renderToString(
      pages({ announcePageChanges: true, initialPageIndex: 1 })
    )
    expect(initial).toContain('role="status"')
    expect(initial).not.toContain('Page 2 of 2')
  })

  it('announces committed requests only and leaves focus on the activating control', () => {
    const options = {
      announcePageChanges: true,
      getPageLabel: (n: number, total: number) => `Section ${n} sur ${total}`
    }
    const { rerender } = render(pages({ ...options, pageIndex: 0 }))
    const status = screen.getByRole('status')
    expect(status).toBeEmptyDOMElement()
    const next = screen.getByRole('button', { name: 'Go to page 2' })
    next.focus()
    fireEvent.click(next)
    expect(status).toBeEmptyDOMElement()
    rerender(pages({ ...options, pageIndex: 1 }))
    expect(next).toHaveFocus()
    expect(status).toHaveTextContent('Section 2 sur 2')
    rerender(pages({ ...options, pageIndex: 1, announcePageChanges: false }))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it.each([false, true])(
    'focuses an accepted imperative destination once with preservePageChildren=%s',
    (preservePageChildren) => {
      const ref = React.createRef<FullPageHandle>()
      const props = {
        focusOnPageChange: true,
        announcePageChanges: true,
        preservePageChildren,
        getPageLabel: (n: number) => `Section ${n}`
      }
      const { rerender } = render(pages({ ...props, pageIndex: 0 }, ref))
      const page = screen.getByRole('group', { name: 'Section 2' })
      const focus = jest.spyOn(page, 'focus')
      expect(ref.current?.goToPage(1)).toBe(true)
      expect(focus).not.toHaveBeenCalled()
      rerender(pages({ ...props, pageIndex: 1 }, ref))
      expect(page).toHaveFocus()
      expect(focus).toHaveBeenCalledWith({ preventScroll: true })
      expect(page).toHaveAttribute('tabindex', '-1')
      expect(screen.getByRole('status')).toBeEmptyDOMElement()
      expect(ref.current?.goToPage(1)).toBe(false)
      expect(focus).toHaveBeenCalledTimes(1)
    }
  )

  it('does not steal focus on wheel changes and falls back for blank labels', () => {
    const { rerender } = render(
      pages({
        focusOnPageChange: true,
        announcePageChanges: true,
        getPageLabel: () => '  '
      })
    )
    const first = screen.getByRole('button', { name: 'Go to page 1' })
    first.focus()
    fireEvent.wheel(screen.getByText('First'), { deltaY: 30 })
    expect(first).toHaveFocus()
    expect(screen.getByRole('status')).toHaveTextContent('Page 2 of 2')
    rerender(
      <FullPage announcePageChanges>
        <div>Only</div>
      </FullPage>
    )
    expect(screen.getByRole('status')).toHaveTextContent('Page 1 of 1')
    rerender(<FullPage announcePageChanges />)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('announces a return to a wrapper that already holds focus', () => {
    const { rerender } = render(
      pages({
        focusOnPageChange: true,
        announcePageChanges: true,
        pageIndex: 0
      })
    )
    const second = screen.getByRole('group', { name: 'Page 2 of 2' })
    second.focus()
    rerender(
      pages({
        focusOnPageChange: true,
        announcePageChanges: true,
        pageIndex: 1
      })
    )
    expect(second).toHaveFocus()
    expect(screen.getByRole('status')).toHaveTextContent('Page 2 of 2')
  })

  it('ignores vetoes and reports the committed index before an animation ends', () => {
    const ref = React.createRef<FullPageHandle>()
    const props = { announcePageChanges: true, scrollDuration: 200 }
    const { rerender } = render(
      pages({ ...props, onBeforePageChange: () => false }, ref)
    )
    expect(ref.current?.goToPage(1)).toBe(false)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    rerender(pages(props, ref))
    act(() => {
      ref.current?.goToPage(1)
    })
    expect(screen.getByRole('status')).toHaveTextContent('Page 2 of 2')
  })
})
