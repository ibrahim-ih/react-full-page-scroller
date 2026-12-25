import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import FullPage from '../index'

let rtlStyle: HTMLStyleElement | undefined
afterEach(() => rtlStyle?.remove())

function mount(horizontal = true, rtl = false) {
  if (rtl) {
    const styles = document.createElement('style')
    styles.textContent = '[role="region"] { direction: rtl }'
    document.head.appendChild(styles)
    rtlStyle = styles
  }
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
  Object.defineProperty(viewport.children[1], 'offsetLeft', {
    value: rtl ? -400 : 400
  })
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

  it('advances with a rightward swipe in RTL', () => {
    const { viewport, scroll, change } = mount(true, true)
    fireEvent.touchStart(viewport, { touches: [{ clientX: 20, clientY: 0 }] })
    fireEvent.touchMove(viewport, { touches: [{ clientX: 100, clientY: 0 }] })
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ left: -400 }))
    expect(change).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ trigger: 'touch' })
    )
  })

  it('keeps negative native offsets in logical order', () => {
    const { viewport, change, scroll } = mount(true, true)
    expect(change).not.toHaveBeenCalled()
    fireEvent.scroll(viewport, { target: { scrollLeft: -240 } })
    expect(change).toHaveBeenLastCalledWith(
      1,
      expect.objectContaining({ trigger: 'scroll' })
    )
    fireEvent.scroll(viewport, { target: { scrollLeft: -40 } })
    expect(change).toHaveBeenLastCalledWith(
      0,
      expect.objectContaining({ trigger: 'scroll' })
    )
    expect(scroll).not.toHaveBeenCalled()
  })

  it.each(['rtl', 'ltr'])(
    'respects nested %s content inside an RTL panel',
    (direction) => {
      const { viewport, change } = mount(true, true)
      const nested = viewport.children[0] as HTMLElement
      Object.assign(nested.style, { direction, overflowX: 'auto' })
      Object.defineProperties(nested, {
        clientWidth: { value: 100 },
        scrollWidth: { value: 300 }
      })
      const sign = direction === 'rtl' ? -1 : 1
      expect(fireEvent.wheel(nested, { deltaX: 100 * sign })).toBe(true)
      nested.scrollLeft = 100 * sign
      expect(fireEvent.wheel(nested, { deltaX: -100 })).toBe(true)
      expect(change).not.toHaveBeenCalled()
      nested.scrollLeft = direction === 'rtl' ? -200 : 0
      expect(fireEvent.wheel(nested, { deltaX: -100 })).toBe(false)
      expect(change).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ trigger: 'wheel' })
      )
    }
  )

  it('preserves horizontal gestures in vertical mode', () => {
    const { viewport, change } = mount(false)
    viewport.focus()
    expect(fireEvent.keyDown(viewport, { key: 'ArrowRight' })).toBe(true)
    expect(fireEvent.wheel(viewport, { deltaX: 100 })).toBe(true)
    expect(change).not.toHaveBeenCalled()
  })
})
