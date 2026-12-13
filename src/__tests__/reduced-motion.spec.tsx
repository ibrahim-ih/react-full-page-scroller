import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import FullPage from '../index'

describe('reduced motion', () => {
  const originalMatchMedia = Object.getOwnPropertyDescriptor(
    window,
    'matchMedia'
  )

  afterEach(() => {
    jest.restoreAllMocks()
    if (originalMatchMedia) {
      Object.defineProperty(window, 'matchMedia', originalMatchMedia)
    } else {
      Reflect.deleteProperty(window, 'matchMedia')
    }
  })

  it('only uses instant navigation when opted in and the preference is set', () => {
    const preference = { matches: true }
    const matchMedia = jest.fn(() => preference)
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: matchMedia
    })
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const pages = (respectReducedMotion: boolean) => (
      <FullPage
        accessibleNavigation
        respectReducedMotion={respectReducedMotion}
      >
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )
    const { rerender } = render(pages(false))
    const second = screen.getByRole('button', { name: 'Go to page 2' })
    fireEvent.click(second)
    expect(scrollTo).toHaveBeenLastCalledWith(0, window.innerHeight)
    expect(matchMedia).not.toHaveBeenCalled()

    rerender(pages(true))
    fireEvent.click(second)
    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 0,
      top: window.innerHeight,
      behavior: 'instant'
    })

    scrollTo.mockClear()
    fireEvent.scroll(window)
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 0,
      top: window.innerHeight,
      behavior: 'instant'
    })

    preference.matches = false
    fireEvent.click(screen.getByRole('button', { name: 'Go to page 1' }))
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0)
  })

  it('keeps existing scrolling when matchMedia is unavailable', () => {
    Reflect.deleteProperty(window, 'matchMedia')
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    render(
      <FullPage accessibleNavigation respectReducedMotion>
        <div>First</div>
        <div>Second</div>
      </FullPage>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }))
    expect(scrollTo).toHaveBeenCalledWith(0, window.innerHeight)
  })
})
