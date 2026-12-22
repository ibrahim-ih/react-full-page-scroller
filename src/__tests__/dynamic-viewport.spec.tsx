import React from 'react'
import { render } from '@testing-library/react'
import FullPage from '../index'

const variable = '--rfps-viewport-height'
const height = 'var(--rfps-viewport-height, 100vh)'

describe('dynamic viewport', () => {
  const css = Object.getOwnPropertyDescriptor(window, 'CSS')
  const observer = Object.getOwnPropertyDescriptor(window, 'ResizeObserver')
  const supports = jest.fn()
  const observe = jest.fn()
  const disconnect = jest.fn()
  beforeEach(() => {
    jest.clearAllMocks()
    supports.mockReturnValue(true)
    Object.defineProperty(window, 'CSS', {
      configurable: true,
      value: { supports }
    })
    Object.defineProperty(window, 'ResizeObserver', {
      configurable: true,
      value: class {
        observe = observe
        disconnect = disconnect
      }
    })
  })
  afterEach(() => {
    if (css) Object.defineProperty(window, 'CSS', css)
    else Reflect.deleteProperty(window, 'CSS')
    if (observer) Object.defineProperty(window, 'ResizeObserver', observer)
    else Reflect.deleteProperty(window, 'ResizeObserver')
  })

  it('switches page and indicator sizing and disconnects on opt-out and unmount', () => {
    const pages = (dynamicViewport: boolean, realignOnResize: boolean) => (
      <FullPage
        dynamicViewport={dynamicViewport}
        realignOnResize={realignOnResize}
      >
        <div>Page</div>
      </FullPage>
    )
    const { container, rerender, unmount } = render(pages(false, false))
    const root = container.firstElementChild as HTMLElement
    const page = root.firstElementChild as HTMLElement
    const indicators = root.lastElementChild as HTMLElement
    expect(page.style.height).toBe('100vh')
    expect(supports).not.toHaveBeenCalled()
    rerender(pages(true, false))
    expect(supports).toHaveBeenCalledWith('height', '100dvh')
    expect(root.style.getPropertyValue(variable)).toBe('100dvh')
    expect(page.style.height).toBe(height)
    expect(indicators.style.height).toBe(height)
    expect(observe).not.toHaveBeenCalled()
    rerender(pages(true, true))
    expect(observe).toHaveBeenCalledWith(root)
    rerender(pages(false, true))
    expect(disconnect).toHaveBeenCalledTimes(1)
    expect(root.style.getPropertyValue(variable)).toBe('')
    expect(page.style.height).toBe('100vh')
    expect(indicators.style.height).toBe('100vh')
    rerender(pages(true, true))
    unmount()
    expect(disconnect).toHaveBeenCalledTimes(2)
  })

  it('falls back to vh in flow mode and keeps custom indicator heights', () => {
    supports.mockReturnValue(false)
    const { container } = render(
      <FullPage
        dynamicViewport
        realignOnResize
        responsiveMode='flow'
        pageIndicatorsContainerStyle={{ height: '50%' }}
      >
        <div>Page</div>
      </FullPage>
    )
    const root = container.firstElementChild as HTMLElement
    const page = root.firstElementChild as HTMLElement
    expect(root.style.getPropertyValue(variable)).toBe('')
    expect(page.style.height).toBe('auto')
    expect(page.style.minHeight).toBe(height)
    expect((root.lastElementChild as HTMLElement).style.height).toBe('50%')
    expect(observe).not.toHaveBeenCalled()
  })
})
