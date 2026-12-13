import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import FullPage from '../index'

describe('active page identity', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  const pages = (names: string[], preserveActivePage = false) => (
    <FullPage
      accessibleNavigation
      preserveActivePage={preserveActivePage}
      pageNav={names.map((title) => ({ title }))}
    >
      {names.map((name) => (
        <div key={name}>{name} content</div>
      ))}
    </FullPage>
  )

  it('keeps the active keyed page on reorder and insertion and clamps when it is removed', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { rerender } = render(pages(['First', 'Second', 'Third'], true))
    fireEvent.click(screen.getByRole('button', { name: 'Second' }))
    expect(screen.getByRole('button', { name: 'Second' })).toHaveAttribute(
      'aria-current',
      'page'
    )

    rerender(pages(['Third', 'First', 'Second'], true))
    expect(screen.getByRole('button', { name: 'Second' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 0,
      top: 2 * window.innerHeight,
      behavior: 'instant'
    })

    rerender(pages(['New', 'Third', 'First', 'Second'], true))
    expect(screen.getByRole('button', { name: 'Second' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 0,
      top: 3 * window.innerHeight,
      behavior: 'instant'
    })

    rerender(pages(['New', 'Third', 'First'], true))
    expect(screen.getByRole('button', { name: 'First' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 0,
      top: 2 * window.innerHeight,
      behavior: 'instant'
    })
  })

  it('falls back to the same position when the active page is removed', () => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { rerender } = render(pages(['First', 'Second', 'Third'], true))
    fireEvent.click(screen.getByRole('button', { name: 'Second' }))
    rerender(pages(['First', 'Third'], true))
    expect(screen.getByRole('button', { name: 'Third' })).toHaveAttribute(
      'aria-current',
      'page'
    )
  })

  it('handles removing all pages and adding them back', () => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { rerender } = render(pages(['First', 'Second'], true))
    fireEvent.click(screen.getByRole('button', { name: 'Second' }))
    rerender(pages([], true))
    rerender(pages(['New'], true))
    expect(screen.getByRole('button', { name: 'New' })).toHaveAttribute(
      'aria-current',
      'page'
    )
  })

  it('keeps the existing position-based behavior by default', () => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { rerender } = render(pages(['First', 'Second', 'Third']))
    fireEvent.click(screen.getByRole('button', { name: 'Second' }))
    rerender(pages(['Second', 'First', 'Third']))
    expect(screen.getByRole('button', { name: 'First' })).toHaveAttribute(
      'aria-current',
      'page'
    )
  })
})
