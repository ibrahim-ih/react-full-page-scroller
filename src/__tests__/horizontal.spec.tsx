import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import FullPage from '../index'

function mount(horizontal = true) {
  const change = jest.fn()
  render(
    <FullPage
      horizontal={horizontal}
      keyboardNavigation
      scrollDuration={0}
      touchThreshold={40}
      onPageIndexChange={change}
    >
      <div>One</div>
      <div>Two</div>
    </FullPage>
  )
  const viewport = screen.getByRole('region')
  const scroll = jest.fn()
  viewport.scrollTo = scroll
  Object.defineProperty(viewport.children[1], 'offsetLeft', { value: 400 })
  return { viewport, scroll, change }
}

describe('horizontal navigation', () => {
  it('uses the dominant touch axis and the configured threshold', () => {
    const { viewport, scroll, change } = mount()
    const touch = (clientX: number, clientY: number) => ({
      touches: [{ clientX, clientY }]
    })
    fireEvent.touchStart(viewport, touch(100, 100))
    expect(fireEvent.touchMove(viewport, touch(95, 20))).toBe(true)
    fireEvent.touchEnd(viewport)
    fireEvent.touchStart(viewport, touch(100, 100))
    fireEvent.touchMove(viewport, touch(75, 100))
    expect(scroll).not.toHaveBeenCalled()
    fireEvent.touchMove(viewport, touch(45, 99))
    expect(scroll).toHaveBeenCalledWith({
      left: 400,
      top: 0,
      behavior: 'instant'
    })
    expect(change).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ trigger: 'touch' })
    )
  })

  it('accepts a vertical wheel and leaves vertical arrows alone', () => {
    const { viewport, scroll } = mount()
    viewport.focus()
    expect(fireEvent.keyDown(viewport, { key: 'ArrowDown' })).toBe(true)
    expect(scroll).not.toHaveBeenCalled()
    expect(fireEvent.wheel(viewport, { deltaY: 100 })).toBe(false)
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ left: 400 }))
  })

  it('tracks native horizontal scroll without realigning', () => {
    const { viewport, scroll, change } = mount()
    fireEvent.scroll(viewport, { target: { scrollLeft: 360 } })
    expect(change).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ trigger: 'scroll' })
    )
    expect(scroll).not.toHaveBeenCalled()
  })

  it('preserves horizontal gestures in vertical mode', () => {
    const { viewport, change } = mount(false)
    viewport.focus()
    expect(fireEvent.keyDown(viewport, { key: 'ArrowRight' })).toBe(true)
    expect(fireEvent.wheel(viewport, { deltaX: 100 })).toBe(true)
    expect(change).not.toHaveBeenCalled()
  })
})
