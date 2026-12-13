import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import FullPage from '../index'

describe('keyed pages', () => {
  it('preserves nested state when pages are reordered, inserted or removed', () => {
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
