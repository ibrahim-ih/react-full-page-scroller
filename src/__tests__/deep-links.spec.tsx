import React, { act } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { fireEvent, render } from '@testing-library/react'
import FullPage from '../index'

describe('section deep links', () => {
  beforeEach(() => {
    jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })

  afterEach(() => {
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}`
    )
    jest.restoreAllMocks()
  })

  it('updates browser subscriptions as section IDs and history sync change', () => {
    const change = jest.fn()
    const pages = (sectionIds?: string[], syncHash = false) => (
      <FullPage
        sectionIds={sectionIds}
        syncHash={syncHash}
        onPageIndexChange={change}
      >
        <div>A</div>
        <div>B</div>
      </FullPage>
    )
    const ids = ['a', 'b']
    const { rerender } = render(pages())
    rerender(pages(ids))
    window.history.replaceState(null, '', '#b')
    fireEvent(window, new HashChangeEvent('hashchange'))
    expect(change).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ trigger: 'history' })
    )

    rerender(pages(ids, true))
    window.history.replaceState(null, '', '#a')
    fireEvent(window, new PopStateEvent('popstate'))
    expect(change).toHaveBeenCalledWith(
      0,
      expect.objectContaining({ trigger: 'history' })
    )

    rerender(pages(ids))
    window.history.replaceState(null, '', '#b')
    fireEvent(window, new PopStateEvent('popstate'))
    expect(change).toHaveBeenCalledTimes(2)
    rerender(pages())
    fireEvent(window, new HashChangeEvent('hashchange'))
    expect(change).toHaveBeenCalledTimes(2)
  })

  it('renders stable section IDs in SSR and resolves the initial hash after hydration', async () => {
    const element = (
      <FullPage
        sectionIds={['intro', 'features']}
        pageNav={[{ title: 'Intro' }, { title: 'Features' }]}
        accessibleNavigation
        showPageIndicators={false}
      >
        <section>Introduction</section>
        <section>Features</section>
      </FullPage>
    )
    const markup = renderToString(element)
    expect(markup).toContain('id="intro"')
    expect(markup).toContain('id="features"')

    window.history.replaceState(null, '', '#features')
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => {})
    const container = document.createElement('div')
    container.innerHTML = markup
    document.body.appendChild(container)
    let root: ReturnType<typeof hydrateRoot> | undefined

    try {
      await act(async () => {
        root = hydrateRoot(container, element)
      })

      expect(
        container.querySelector('button[aria-current="page"]')
      ).toHaveTextContent('Features')
      expect(scrollTo).toHaveBeenCalledWith(0, window.innerHeight)
      expect(consoleError).not.toHaveBeenCalled()
    } finally {
      if (root) {
        await act(async () => {
          root?.unmount()
        })
      }
      container.remove()
    }
  })

  it.each(['#missing', '#%E0%A4%A'])(
    'ignores unknown or malformed initial hashes: %s',
    (hash) => {
      window.history.replaceState(null, '', hash)
      const onPageIndexChange = jest.fn()
      const scrollTo = jest
        .spyOn(window, 'scrollTo')
        .mockImplementation(() => {})

      const { container } = render(
        <FullPage
          sectionIds={['intro', 'features']}
          pageNav={[{ title: 'Intro' }, { title: 'Features' }]}
          accessibleNavigation
          showPageIndicators={false}
          initialPageIndex={1}
          onPageIndexChange={onPageIndexChange}
        >
          <section>Introduction</section>
          <section>Features</section>
        </FullPage>
      )

      expect(
        container.querySelector('button[aria-current="page"]')
      ).toHaveTextContent('Features')
      expect(onPageIndexChange).not.toHaveBeenCalled()
      expect(scrollTo).toHaveBeenCalledWith(0, window.innerHeight)
    }
  )

  it('rejects duplicate IDs, mismatched page counts, and hash sync without IDs', () => {
    expect(() =>
      renderToString(
        <FullPage sectionIds={['same', 'same']}>
          <div />
          <div />
        </FullPage>
      )
    ).toThrow(TypeError)

    expect(() =>
      renderToString(
        <FullPage sectionIds={['only-one']}>
          <div />
          <div />
        </FullPage>
      )
    ).toThrow(RangeError)

    expect(() => renderToString(<FullPage syncHash />)).toThrow(TypeError)
  })

  it('does not write URLs by default but follows matching external hash changes', () => {
    const pushState = jest.spyOn(window.history, 'pushState')
    const { getByRole } = render(
      <FullPage
        sectionIds={['intro', 'features']}
        pageNav={[{ title: 'Intro' }, { title: 'Features' }]}
        accessibleNavigation
        showPageIndicators={false}
      >
        <section>Introduction</section>
        <section>Features</section>
      </FullPage>
    )

    fireEvent.click(getByRole('button', { name: 'Features' }))
    expect(window.location.hash).toBe('')
    expect(pushState).not.toHaveBeenCalled()

    window.history.replaceState(null, '', '#intro')
    act(() => {
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })

    expect(getByRole('button', { name: 'Intro' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(pushState).not.toHaveBeenCalled()
  })

  it('resolves browser hash changes and synchronizes page navigation when enabled', () => {
    const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const pushState = jest.spyOn(window.history, 'pushState')
    const { getByRole } = render(
      <FullPage
        sectionIds={['intro', 'features']}
        syncHash
        pageNav={[{ title: 'Intro' }, { title: 'Features' }]}
        accessibleNavigation
        showPageIndicators={false}
      >
        <section>Introduction</section>
        <section>Features</section>
      </FullPage>
    )

    fireEvent.click(getByRole('button', { name: 'Features' }))
    expect(window.location.hash).toBe('#features')
    expect(pushState).toHaveBeenCalledWith(
      window.history.state,
      '',
      '#features'
    )

    window.history.replaceState(null, '', '#intro')
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
    })

    expect(getByRole('button', { name: 'Intro' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(pushState).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0)
  })

  it('requests controlled updates from history without writing a feedback entry', () => {
    const pushState = jest.spyOn(window.history, 'pushState')
    const events: string[] = []
    const ControlledScroller = (): React.ReactElement => {
      const [pageIndex, setPageIndex] = React.useState(0)
      return (
        <FullPage
          pageIndex={pageIndex}
          sectionIds={['intro', 'features']}
          syncHash
          pageNav={[{ title: 'Intro' }, { title: 'Features' }]}
          accessibleNavigation
          showPageIndicators={false}
          onPageIndexChange={(index, event) => {
            events.push(event.trigger)
            setPageIndex(index)
          }}
        >
          <section>Introduction</section>
          <section>Features</section>
        </FullPage>
      )
    }
    const { getByRole } = render(<ControlledScroller />)

    window.history.replaceState(null, '', '#features')
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
    })

    expect(getByRole('button', { name: 'Features' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(events).toEqual(['history'])
    expect(pushState).not.toHaveBeenCalled()
  })

  it('restores the initial page when history returns to a URL without a hash', () => {
    const { getByRole } = render(
      <FullPage
        sectionIds={['intro', 'features']}
        syncHash
        pageNav={[{ title: 'Intro' }, { title: 'Features' }]}
        accessibleNavigation
        showPageIndicators={false}
      >
        <section>Introduction</section>
        <section>Features</section>
      </FullPage>
    )

    fireEvent.click(getByRole('button', { name: 'Features' }))
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}`
    )
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
    })

    expect(getByRole('button', { name: 'Intro' })).toHaveAttribute(
      'aria-current',
      'page'
    )
  })

  it('re-resolves a matching hash when dynamic pages are added', () => {
    const pages = (includeFeatures: boolean) => (
      <FullPage
        sectionIds={includeFeatures ? ['intro', 'features'] : ['intro']}
        pageNav={
          includeFeatures
            ? [{ title: 'Intro' }, { title: 'Features' }]
            : [{ title: 'Intro' }]
        }
        accessibleNavigation
        showPageIndicators={false}
      >
        <section key='intro'>Introduction</section>
        {includeFeatures && <section key='features'>Features</section>}
      </FullPage>
    )
    const { getByRole, rerender } = render(pages(false))

    window.history.replaceState(null, '', '#features')
    rerender(pages(true))

    expect(getByRole('button', { name: 'Features' })).toHaveAttribute(
      'aria-current',
      'page'
    )
  })

  it('does not reapply a stale hash on unrelated rerenders by default', () => {
    window.history.replaceState(null, '', '#features')
    const pages = (revision: number) => (
      <FullPage
        sectionIds={['intro', 'features']}
        pageNav={[{ title: 'Intro' }, { title: 'Features' }]}
        accessibleNavigation
        showPageIndicators={false}
      >
        <section>Introduction {revision}</section>
        <section>Features</section>
      </FullPage>
    )
    const { getByRole, rerender } = render(pages(0))

    fireEvent.click(getByRole('button', { name: 'Intro' }))
    expect(getByRole('button', { name: 'Intro' })).toHaveAttribute(
      'aria-current',
      'page'
    )

    rerender(pages(1))

    expect(getByRole('button', { name: 'Intro' })).toHaveAttribute(
      'aria-current',
      'page'
    )
  })
})
