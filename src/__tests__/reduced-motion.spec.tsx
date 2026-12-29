import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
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

  it('disables the default indicator transition when reduced motion is enabled', () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: jest.fn(() => ({ matches: true }))
    })
    const { container } = render(
      <FullPage respectReducedMotion>
        <div>Page</div>
      </FullPage>
    )
    const indicator = Array.from(container.querySelectorAll('div')).find(
      (element) => element.style.borderRadius === '4px'
    )

    expect(indicator?.style.transition).toBe('none')
  })

  it('preserves application-provided indicator transitions', () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: jest.fn(() => ({ matches: true }))
    })
    const { container } = render(
      <FullPage
        respectReducedMotion
        indicatorStyle={{
          borderRadius: '4px',
          transition: 'width 500ms ease'
        }}
      >
        <div>Page</div>
      </FullPage>
    )
    const indicator = Array.from(container.querySelectorAll('div')).find(
      (element) => element.style.borderRadius === '4px'
    )

    expect(indicator?.style.transition).toBe('width 500ms')
  })

  it('updates the default indicator transition when the preference changes', () => {
    let updatePreference = (_event: MediaQueryListEvent): void => {}
    const removeEventListener = jest.fn()
    const mediaQuery = {
      matches: true,
      addEventListener: jest.fn(
        (_type: string, listener: (event: MediaQueryListEvent) => void) => {
          updatePreference = listener
        }
      ),
      removeEventListener
    }
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: jest.fn(() => mediaQuery)
    })
    const { container, unmount } = render(
      <FullPage respectReducedMotion>
        <div>Page</div>
      </FullPage>
    )
    const indicator = Array.from(container.querySelectorAll('div')).find(
      (element) => element.style.borderRadius === '4px'
    )
    const event = new Event('change')
    Object.defineProperty(event, 'matches', { value: false })

    expect(indicator?.style.transition).toBe('none')
    act(() => updatePreference(event as MediaQueryListEvent))
    expect(indicator?.style.transition).toBe('width 500ms')

    unmount()
    expect(removeEventListener).toHaveBeenCalledWith('change', updatePreference)
  })

  it('removes the legacy media listener and restores transitions when disabled', () => {
    const query = {
      matches: true,
      addListener: jest.fn(),
      removeListener: jest.fn()
    }
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => query
    })
    const view = (enabled: boolean) => (
      <FullPage respectReducedMotion={enabled}>
        <div>Page</div>
      </FullPage>
    )
    const { container, rerender, unmount } = render(view(true))
    const indicator = container.querySelector<HTMLElement>(
      'div[style*="border-radius"]'
    )
    expect(indicator?.style.transition).toBe('none')
    const listener = query.addListener.mock.calls[0][0]
    rerender(view(false))
    expect(query.removeListener).toHaveBeenCalledWith(listener)
    expect(indicator?.style.transition).toBe('width 500ms')
    unmount()
    expect(query.removeListener).toHaveBeenCalledTimes(1)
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
