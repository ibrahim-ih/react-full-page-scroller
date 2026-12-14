import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import FullPage, { type FullPageHandle } from '../index'

describe('configurable and custom navigation controls', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('hides built-in controls without validating their unused labels', () => {
    const getPageIndicatorLabel = jest.fn(() => ' ')
    const { container } = render(
      <FullPage
        accessibleNavigation
        showPageNav={false}
        showPageIndicators={false}
        getPageIndicatorLabel={getPageIndicatorLabel}
        pageNav={[{ title: '' }, { title: '  ' }]}
      >
        <div>First page</div>
        <div>Second page</div>
      </FullPage>
    )

    expect(container.querySelector('.page-nav')).not.toBeInTheDocument()
    expect(container.querySelectorAll('button')).toHaveLength(0)
    expect(getPageIndicatorLabel).not.toHaveBeenCalled()
  })

  it('applies public classes and positioning styles to built-in control containers', () => {
    const { container } = render(
      <FullPage
        accessibleNavigation
        pageNav={[{ title: 'First page' }]}
        pageNavContainerClassName='custom-page-nav'
        pageNavContainerStyle={{ position: 'fixed', right: '16px' }}
        pageIndicatorsContainerClassName='custom-page-indicators'
        pageIndicatorsContainerStyle={{ position: 'absolute', top: '8px' }}
      >
        <div>First page</div>
      </FullPage>
    )

    expect(container.querySelector('.custom-page-nav')).toHaveStyle({
      position: 'fixed',
      right: '16px'
    })
    expect(container.querySelector('.custom-page-indicators')).toHaveStyle({
      position: 'absolute',
      top: '8px'
    })
  })

  it('positions the indicator container independently from its default dots', () => {
    const { container } = render(
      <FullPage
        pageIndicatorsContainerClassName='custom-page-indicators'
        pageIndicatorsContainerStyle={{ position: 'absolute', right: '16px' }}
      >
        <div>First page</div>
        <div>Second page</div>
      </FullPage>
    )
    const indicators = container.querySelector('.custom-page-indicators')

    expect(indicators).toHaveStyle({ position: 'absolute', right: '16px' })
    expect(indicators?.children).toHaveLength(2)
    expect(indicators?.children[0]).toHaveStyle({
      width: '20px',
      height: '8px'
    })
    expect(indicators?.children[1]).toHaveStyle({ width: '8px', height: '8px' })
  })

  it('keeps external page controls synchronized, disabled at bounds, and dynamic', () => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const CustomScroller = () => {
      const scroller = React.useRef<FullPageHandle>(null)
      const [pages, setPages] = React.useState(['First', 'Second'])
      const [pageIndex, setPageIndex] = React.useState(0)
      const removeLastPage = (): void => {
        setPages((current) => current.slice(0, -1))
        setPageIndex((current) => Math.min(current, pages.length - 2))
      }

      return (
        <>
          <nav aria-label='Custom page controls'>
            <button
              type='button'
              disabled={pageIndex === 0}
              onClick={() => scroller.current?.goToPage(pageIndex - 1)}
            >
              Previous page
            </button>
            {pages.map((title, index) => (
              <button
                type='button'
                aria-current={pageIndex === index ? 'page' : undefined}
                key={title}
                onClick={() => scroller.current?.goToPage(index)}
              >
                {title} page
              </button>
            ))}
            <button
              type='button'
              disabled={pageIndex === pages.length - 1}
              onClick={() => scroller.current?.goToPage(pageIndex + 1)}
            >
              Next page
            </button>
            <button
              type='button'
              onClick={() => setPages((current) => [...current, 'Third'])}
            >
              Add page
            </button>
            {pages.length > 1 && (
              <button type='button' onClick={removeLastPage}>
                Remove last page
              </button>
            )}
          </nav>
          <FullPage
            ref={scroller}
            accessibleNavigation
            keyboardNavigation
            pageIndex={pageIndex}
            onPageIndexChange={setPageIndex}
            pageNav={pages.map((title) => ({ title }))}
            showPageNav={false}
            showPageIndicators={false}
            scrollLockDuration={0}
          >
            {pages.map((title) => (
              <div key={title}>{title} content</div>
            ))}
          </FullPage>
        </>
      )
    }

    render(<CustomScroller />)

    const region = screen.getByRole('region', { name: 'Full page navigation' })
    const previous = screen.getByRole('button', { name: 'Previous page' })
    const next = screen.getByRole('button', { name: 'Next page' })
    expect(previous).toBeDisabled()
    expect(next).toBeEnabled()
    expect(region.querySelectorAll('button')).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'First page' })).toHaveAttribute(
      'aria-current',
      'page'
    )

    fireEvent.click(next)
    expect(screen.getByRole('button', { name: 'Second page' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(previous).toBeEnabled()
    expect(next).toBeDisabled()

    fireEvent.click(previous)
    expect(screen.getByRole('button', { name: 'First page' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(previous).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Add page' }))
    const thirdPage = screen.getByRole('button', { name: 'Third page' })
    thirdPage.focus()
    fireEvent.click(thirdPage)
    expect(thirdPage).toHaveFocus()
    expect(thirdPage).toHaveAttribute('aria-current', 'page')
    expect(previous).toBeEnabled()
    expect(next).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Remove last page' }))
    expect(screen.queryByRole('button', { name: 'Third page' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Second page' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(next).toBeDisabled()
  })

  it('updates custom current-page state after keyboard navigation', () => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const KeyboardScroller = () => {
      const [pageIndex, setPageIndex] = React.useState(0)

      return (
        <>
          <button
            type='button'
            aria-current={pageIndex === 0 ? 'page' : undefined}
          >
            First page
          </button>
          <button
            type='button'
            aria-current={pageIndex === 1 ? 'page' : undefined}
          >
            Second page
          </button>
          <FullPage
            accessibleNavigation
            keyboardNavigation
            pageIndex={pageIndex}
            onPageIndexChange={setPageIndex}
            showPageNav={false}
            showPageIndicators={false}
            scrollLockDuration={0}
          >
            <div>First content</div>
            <div>Second content</div>
          </FullPage>
        </>
      )
    }

    render(<KeyboardScroller />)
    const region = screen.getByRole('region', { name: 'Full page navigation' })
    region.focus()
    fireEvent.keyDown(region, { key: 'ArrowDown' })

    expect(screen.getByRole('button', { name: 'Second page' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(region).toHaveFocus()
  })
})
