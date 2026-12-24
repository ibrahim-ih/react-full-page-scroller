import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import FullPage from '../index'

describe('scrollContainer', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('uses local offsets for touch navigation and removes listeners on mode change', () => {
    const scrollWindow = jest
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => {})
    const view = (local: boolean) => (
      <FullPage
        scrollContainer={local}
        keyboardNavigation
        scrollDuration={0}
        scrollLockDuration={0}
      >
        <div>One</div>
        <div>Two</div>
      </FullPage>
    )
    const { rerender } = render(view(true))
    const viewport = screen.getByRole('region')
    const remove = jest.spyOn(viewport, 'removeEventListener')
    const scroll = jest.fn()
    viewport.scrollTo = scroll
    Object.defineProperty(viewport.children[1], 'offsetTop', { value: 290 })
    fireEvent.touchStart(viewport, { touches: [{ clientX: 0, clientY: 240 }] })
    fireEvent.touchMove(viewport, { touches: [{ clientX: 0, clientY: 10 }] })
    expect(scroll).toHaveBeenCalledWith({
      left: 0,
      top: 290,
      behavior: 'instant'
    })
    expect(scrollWindow).not.toHaveBeenCalled()
    rerender(view(false))
    expect(remove).toHaveBeenCalledWith('wheel', expect.any(Function), {
      passive: false
    })
    const page = screen.getByRole('region').children[0] as HTMLElement
    expect(page.style.height).toBe('100vh')
  })
})
