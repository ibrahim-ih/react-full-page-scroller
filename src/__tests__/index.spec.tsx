import React, { act } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { fireEvent, render, screen } from '@testing-library/react'
import FullPage from '../index'

describe('FullPage', () => {
  it('renders the scroller and page content', async () => {
    const { findByText } = render(
      <FullPage>
        <div>Full page content</div>
      </FullPage>
    )

    expect(await findByText('Full page content')).toBeInTheDocument()
  })

  it('hydrates server output without a markup mismatch', async () => {
    const element = (
      <FullPage>
        <div>Hydrated content</div>
      </FullPage>
    )
    const container = document.createElement('div')
    container.innerHTML = renderToString(element)
    document.body.appendChild(container)
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    let root: ReturnType<typeof hydrateRoot> | undefined

    try {
      await act(async () => {
        root = hydrateRoot(container, element)
      })

      expect(container.textContent).toBe('Hydrated content')
      expect(consoleError).not.toHaveBeenCalled()
    } finally {
      const hydratedRoot = root
      if (hydratedRoot) {
        await act(async () => {
          hydratedRoot.unmount()
        })
      }
      container.remove()
      consoleError.mockRestore()
    }
  })

  it('preserves keyed page content state when pages are reordered or inserted', () => {
    function Counter({ name }: { name: string }): React.ReactElement {
      const [count, setCount] = React.useState(0)
      return (
        <button onClick={() => setCount(count + 1)}>
          {name}: {count}
        </button>
      )
    }

    const renderPages = (names: string[]) => (
      <FullPage>
        {names.map((name) => (
          <div key={name}>
            <Counter name={name} />
          </div>
        ))}
      </FullPage>
    )

    const { rerender } = render(renderPages(['First', 'Second']))
    fireEvent.click(screen.getByRole('button', { name: 'First: 0' }))
    rerender(renderPages(['Second', 'New', 'First']))

    expect(screen.getByRole('button', { name: 'First: 1' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Second: 0' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'New: 0' })).toBeVisible()

    rerender(renderPages(['First', 'New']))
    expect(screen.getByRole('button', { name: 'First: 1' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Second: 0' })).toBeNull()
  })
})
