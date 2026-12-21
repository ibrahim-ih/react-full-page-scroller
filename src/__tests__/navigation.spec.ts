import { createNavigationEngine, pageAtScroll } from '../core/navigation'

describe('navigation engine', () => {
  it('isolates pending requests and consumes their metadata only once', () => {
    const first = createNavigationEngine()
    const second = createNavigationEngine()
    const event = { previousIndex: 0, nextIndex: 1, trigger: 'scroll' } as const
    const external = { event: { ...event, trigger: 'controlled' }, align: true }
    const commit = jest.fn()
    expect(first.request({ pageIndex: 0 }, 2, event, false, commit)).toBe(true)
    expect(commit).not.toHaveBeenCalled()
    expect(second.resolveControlled(0, 1)).toEqual(external)
    expect(first.resolveControlled(0, 1)).toEqual({ event, align: false })
    expect(first.resolveControlled(0, 1)).toEqual(external)
  })

  it('discards stale requests after a different controlled update or a child change', () => {
    const engine = createNavigationEngine()
    const event = { previousIndex: 0, nextIndex: 1, trigger: 'wheel' } as const
    const request = () =>
      engine.request({ pageIndex: 0 }, 3, event, true, jest.fn())
    request()
    expect(engine.resolveControlled(0, 2).event.trigger).toBe('controlled')
    expect(engine.resolveControlled(2, 1).event.trigger).toBe('controlled')
    request()
    engine.clearPending()
    expect(engine.resolveControlled(0, 1).event.trigger).toBe('controlled')
  })

  it.each([true, false])(
    'keeps offset reads logarithmic for 4096 pages (flow: %s)',
    (flow) => {
      const top = jest.fn((index: number) => index * 100)
      expect(pageAtScroll(4096, 204875, flow, top)).toBe(flow ? 2048 : 2049)
      expect(top.mock.calls.length).toBeLessThanOrEqual(15)
    }
  )
})
