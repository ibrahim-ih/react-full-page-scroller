import React, { act } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import FullPage from '../index'

describe('preservePageChildren', () => {
  it('keeps the existing rendering behavior unless explicitly enabled', () => {
    const { container } = render(
      <FullPage>
        <section className='legacy' aria-label='Original element'>
          Legacy content
        </section>
      </FullPage>
    )
    expect(container.querySelector('section')).toBeNull()
    expect(screen.getByText('Legacy content')).toHaveClass('legacy')
    expect(
      screen.queryByRole('region', { name: 'Original element' })
    ).toBeNull()
  })

  it('renders direct components and preserves their props, DOM semantics and refs', () => {
    const ref = React.createRef<HTMLElement>()
    const onClick = jest.fn()
    const onSubmit = jest.fn((event: React.FormEvent) => event.preventDefault())

    function Section({ title }: { title: string }): React.ReactElement {
      return (
        <section ref={ref} aria-label={title} className='section'>
          <form onSubmit={onSubmit}>
            <label>
              Name
              <input name='name' />
            </label>
            <button type='submit' onClick={onClick}>
              Save
            </button>
          </form>
        </section>
      )
    }

    const { container } = render(
      <FullPage preservePageChildren>
        <Section title='Profile' />
      </FullPage>
    )
    const section = screen.getByRole('region', { name: 'Profile' })
    expect(ref.current).toBe(section)
    expect(section).toHaveClass('section')
    expect(section.parentElement?.style.height).toBe('100vh')
    expect(section.parentElement?.style.width).toBe('100vw')
    expect(container.querySelector('input')).toHaveAttribute('name', 'name')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('preserves direct native elements and their refs', () => {
    const ref = React.createRef<HTMLAnchorElement>()
    const handleClick = jest.fn((event: React.MouseEvent) =>
      event.preventDefault()
    )
    render(
      <FullPage preservePageChildren>
        <a
          ref={ref}
          href='/details'
          onClick={handleClick}
          data-testid='link'
          className='native-link'
          style={{ color: 'red' }}
        >
          Read more
        </a>
      </FullPage>
    )
    const link = screen.getByRole('link', { name: 'Read more' })
    expect(ref.current).toBe(link)
    expect(link).toHaveAttribute('href', '/details')
    expect(link).toHaveAttribute('data-testid', 'link')
    expect(link).toHaveClass('native-link')
    expect(link).toHaveStyle({ color: 'rgb(255, 0, 0)' })
    expect(link.parentElement).not.toHaveClass('native-link')
    expect(link.parentElement?.style.color).toBe('')
    fireEvent.click(link)
    expect(handleClick).toHaveBeenCalledTimes(1)
  })

  it('keeps keyed component state after pages are reordered', () => {
    class Counter extends React.Component<{ name: string }, { count: number }> {
      state = { count: 0 }

      render(): React.ReactElement {
        return (
          <button
            onClick={() => this.setState({ count: this.state.count + 1 })}
          >
            {this.props.name}: {this.state.count}
          </button>
        )
      }
    }

    const firstRef = React.createRef<Counter>()
    const pages = (names: string[]) => (
      <FullPage preservePageChildren>
        {names.map((name) => (
          <Counter
            key={name}
            name={name}
            ref={name === 'First' ? firstRef : undefined}
          />
        ))}
      </FullPage>
    )
    const { rerender } = render(pages(['First', 'Second']))
    const firstInstance = firstRef.current
    expect(firstInstance).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'First: 0' }))
    rerender(pages(['Second', 'First']))
    expect(firstRef.current).toBe(firstInstance)
    expect(screen.getByRole('button', { name: 'First: 1' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Second: 0' })).toBeVisible()
  })

  it('preserves fragments and text while omitting conditional empty children', () => {
    const { container } = render(
      <FullPage preservePageChildren>
        <>
          <h1>Fragment heading</h1>
          <a href='#details'>Details</a>
        </>
        {'Text page'}
        {false}
        {null}
      </FullPage>
    )
    expect(
      screen.getByRole('heading', { name: 'Fragment heading' })
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Details' })).toHaveAttribute(
      'href',
      '#details'
    )
    expect(screen.getByText('Text page')).toBeVisible()
    expect(container.firstElementChild?.children).toHaveLength(3)
  })

  it('renders and hydrates preserved children without markup mismatches', async () => {
    function Section(): React.ReactElement {
      return <section aria-label='Server page'>Server content</section>
    }
    const element = (
      <FullPage preservePageChildren preserveActivePage>
        <Section />
      </FullPage>
    )
    const container = document.createElement('div')
    container.innerHTML = renderToString(element)
    document.body.appendChild(container)
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    const recoverableErrors: unknown[] = []
    let root: ReturnType<typeof hydrateRoot> | undefined

    try {
      expect(container.querySelector('section')).toHaveAttribute(
        'aria-label',
        'Server page'
      )
      await act(async () => {
        root = hydrateRoot(container, element, {
          onRecoverableError: (error) => recoverableErrors.push(error)
        })
      })
      expect(consoleError).not.toHaveBeenCalled()
      expect(recoverableErrors).toEqual([])
    } finally {
      if (root) {
        await act(async () => root?.unmount())
      }
      container.remove()
      consoleError.mockRestore()
    }
  })
})
