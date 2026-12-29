import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import FullPage from '../index'

describe('accessible navigation controls', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('preserves the historical controls by default', () => {
    const getPageIndicatorLabel = jest.fn()
    const { container } = render(
      <FullPage
        pageNav={[{ title: 'First' }]}
        getPageIndicatorLabel={getPageIndicatorLabel}
      >
        <div>Page</div>
      </FullPage>
    )

    expect(container.querySelectorAll('button')).toHaveLength(0)
    expect(getPageIndicatorLabel).not.toHaveBeenCalled()
  })

  it('keeps custom indicator styles when switching to native controls', () => {
    const view = (accessible: boolean, active?: React.CSSProperties) => (
      <FullPage
        accessibleNavigation={accessible}
        indicatorStyle={{ width: 18, backgroundColor: '#f00' }}
        indicatorStyleActive={active}
      >
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )
    const { container, rerender } = render(view(false))
    const dots = container.querySelectorAll<HTMLElement>(
      'div[style*="background-color"]'
    )
    expect(dots[0]).toHaveStyle({ width: '18px', backgroundColor: '#fff' })
    expect(dots[1]).toHaveStyle({ width: '18px', backgroundColor: '#f00' })
    rerender(view(true))
    const [first, second] = screen.getAllByRole('button')
    expect(first).toHaveStyle({ width: '40px', backgroundColor: '#f00' })
    expect(second).toHaveStyle({ width: '18px', backgroundColor: '#f00' })
    rerender(view(true, { width: 30 }))
    expect(first).toHaveStyle({ width: '30px', backgroundColor: '#f00' })
  })

  it('names controls, exposes the current page and preserves focus on navigation', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    render(
      <FullPage
        accessibleNavigation
        getPageIndicatorLabel={(page) => `Aller à la page ${page}`}
        pageNav={[{ title: 'First' }, { title: '' }, { title: 'Third' }]}
      >
        <div>First content</div>
        <div>Second content</div>
        <div>Third content</div>
      </FullPage>
    )

    const first = screen.getByRole('button', { name: 'First' })
    const third = screen.getByRole('button', { name: 'Third' })
    const secondIndicator = screen.getByRole('button', {
      name: 'Aller à la page 2'
    })
    expect(screen.getAllByRole('button')).toHaveLength(5)
    expect(first).toHaveAttribute('type', 'button')
    expect(first).toHaveAttribute('aria-current', 'page')
    expect(
      screen.getByRole('button', { name: 'Aller à la page 1' })
    ).toHaveAttribute('aria-current', 'page')
    expect(
      screen.getByRole('button', { name: 'Aller à la page 1' })
    ).toHaveStyle({ width: '40px', height: '24px' })
    expect(secondIndicator).toHaveStyle({ width: '24px', height: '24px' })

    third.focus()
    fireEvent.click(third)
    expect(third).toHaveFocus()
    expect(scrollTo).toHaveBeenLastCalledWith(0, 2 * window.innerHeight)
    expect(third).toHaveAttribute('aria-current', 'page')
    expect(first).not.toHaveAttribute('aria-current')
    expect(
      screen.getByRole('button', { name: 'Aller à la page 3' })
    ).toHaveAttribute('aria-current', 'page')

    secondIndicator.focus()
    fireEvent.click(secondIndicator)
    expect(secondIndicator).toHaveFocus()
    expect(scrollTo).toHaveBeenLastCalledWith(0, window.innerHeight)
    expect(secondIndicator).toHaveAttribute('aria-current', 'page')
    expect(third).not.toHaveAttribute('aria-current')
  })

  it('updates current controls when pages are removed', () => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const renderPages = (second: boolean) => (
      <FullPage
        accessibleNavigation
        pageNav={[{ title: 'First' }, { title: 'Second' }]}
      >
        <div key='first'>First content</div>
        {second && <div key='second'>Second content</div>}
      </FullPage>
    )
    const { rerender } = render(renderPages(true))
    fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }))
    rerender(renderPages(false))

    expect(screen.queryByRole('button', { name: 'Second' })).toBeNull()
    expect(screen.getByRole('button', { name: 'First' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(
      screen.getByRole('button', { name: 'Go to page 1' })
    ).toHaveAttribute('aria-current', 'page')
  })

  it('rejects inaccessible names instead of rendering unnamed controls', () => {
    expect(() =>
      renderToString(
        <FullPage accessibleNavigation getPageIndicatorLabel={() => '  '}>
          <div>Page</div>
        </FullPage>
      )
    ).toThrow('getPageIndicatorLabel')
    expect(() =>
      renderToString(
        <FullPage accessibleNavigation pageNav={[{ title: '  ' }]}>
          <div>Page</div>
        </FullPage>
      )
    ).toThrow('Navigation titles')
  })
})
