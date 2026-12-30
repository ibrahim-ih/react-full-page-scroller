import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import FullPage, {
  type FullPageProps,
  type FullPageNavigationHandle
} from '../index'
import { NavigationControls } from '../controls'

describe('optional previous and next buttons', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('only adds controls when requested and keeps page indices separate', () => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const change = jest.fn()
    const ref = React.createRef<FullPageNavigationHandle>()
    const app = (controls?: FullPageProps['navigationControls']) => (
      <FullPage
        ref={ref}
        navigationControls={controls}
        onPageIndexChange={change}
        showPageNav={false}
        showPageIndicators={false}
      >
        <div>One</div>
        <div>Two</div>
      </FullPage>
    )
    const { rerender } = render(app())
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    rerender(app(<NavigationControls />))
    expect(ref.current!.getTotalPages()).toBe(2)
    const previous = screen.getByRole('button', { name: 'Previous page' })
    const next = screen.getByRole('button', { name: 'Next page' })
    expect(previous).toHaveAttribute('type', 'button')
    expect(next).toHaveAttribute('type', 'button')
    expect(previous).toBeDisabled()
    fireEvent.click(next)
    expect(next).toBeDisabled()
    expect(previous).toBeEnabled()
    fireEvent.click(previous)
    expect(change.mock.calls).toEqual([
      [1, { previousIndex: 0, nextIndex: 1, trigger: 'navigation' }],
      [0, { previousIndex: 1, nextIndex: 0, trigger: 'navigation' }]
    ])
    rerender(app())
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('renders localized names on the server and rejects empty labels', () => {
    const view = (previousLabel: string) => (
      <FullPage
        navigationControls={
          <NavigationControls
            previousLabel={previousLabel}
            nextLabel='Suivant'
          />
        }
      >
        <div>One</div>
        <div>Two</div>
      </FullPage>
    )
    const html = renderToString(view('Précédent'))
    expect(html).toContain('Précédent')
    expect(html).toContain('Suivant')
    expect(() => renderToString(view('  '))).toThrow('non-empty labels')
  })

  it('keeps both buttons disabled for a single page even with looping', () => {
    render(
      <FullPage loop navigationControls={<NavigationControls />}>
        <div>One</div>
      </FullPage>
    )
    expect(screen.getAllByRole('button')).toHaveLength(2)
    for (const button of screen.getAllByRole('button'))
      expect(button).toBeDisabled()
  })
})
