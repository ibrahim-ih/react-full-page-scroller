import React, { useState } from 'react'
import {
  FullPage,
  useFullPage,
  type PageChangeTrigger
} from 'react-full-page-scroller'

const pages = ['Introduction', 'How it works', 'Next steps']

function CustomPage({ title }: { title: string }): React.ReactElement {
  const [count, setCount] = useState(0)
  const { prev, next, isFirstPage, isLastPage, pageIndex, totalPages } =
    useFullPage()

  return (
    <div className='demo-page page-navigation'>
      <section className='page-content section-copy'>
        <span className='eyebrow'>
          CUSTOM COMPONENT · {pageIndex + 1} / {totalPages}
        </span>
        <h2>{title}</h2>
        <p>
          <code>preservePageChildren</code> renders this component with its
          props and state.
        </p>
        <button
          className='copy-button'
          type='button'
          onClick={() => setCount((value) => value + 1)}
        >
          Count: {count}
        </button>
        <p>
          Use <code>useFullPage()</code> to navigate away and back. The counter
          keeps its state.
        </p>
        <nav className='hook-controls' aria-label='Page controls'>
          <button type='button' disabled={isFirstPage} onClick={prev}>
            Previous page
          </button>
          <button type='button' disabled={isLastPage} onClick={next}>
            Next page
          </button>
        </nav>
      </section>
    </div>
  )
}

export default function ControlledExample(): React.ReactElement {
  const [pageIndex, setPageIndex] = useState(0)
  const [completedPage, setCompletedPage] = useState<number | null>(null)
  const [lastTrigger, setLastTrigger] = useState<PageChangeTrigger | null>(null)

  return (
    <div className='controlled-example'>
      <FullPage
        pageIndex={pageIndex}
        onPageIndexChange={setPageIndex}
        onAfterPageChange={(event) => setLastTrigger(event.trigger)}
        dynamicViewport
        realignOnResize
        wheelThreshold={8}
        touchThreshold={24}
        scrollDuration={250}
        respectReducedMotion
        onTransitionEnd={({ nextIndex }) => setCompletedPage(nextIndex + 1)}
        showPageNav={false}
        showPageIndicators={false}
        keyboardNavigation
        keyboardNavigationLabel='Controlled example pages'
        preservePageChildren
      >
        <div className='demo-page'>
          <main className='page-content section-copy'>
            <span className='eyebrow'>CONTROLLED STATE</span>
            <h1>
              React controls <span>the page.</span>
            </h1>
            <p>
              This example uses <code>pageIndex</code> and{' '}
              <code>onPageIndexChange</code>.
            </p>
            <p>
              Use the buttons or arrow keys. This demo accepts wheel movements
              of at least 8 px and swipes of at least 24 px.
            </p>
            <a className='github-link' href='./'>
              Back to the main demo
            </a>
          </main>
        </div>
        <CustomPage title='One source of truth.' />
        <div className='demo-page page-indicators'>
          <section className='page-content section-copy'>
            <span className='eyebrow'>CONTROLLED STATE · 03</span>
            <h2>
              Make it <em>your own.</em>
            </h2>
            <p>
              External buttons can update the same state directly. The latest
              change trigger is displayed below.
            </p>
            <p>
              Scroller interactions request an index through{' '}
              <code>onPageIndexChange</code>; the parent updates{' '}
              <code>pageIndex</code> to accept it.
            </p>
          </section>
        </div>
      </FullPage>
      <div className='controlled-toolbar'>
        <nav aria-label='Controlled example navigation'>
          {pages.map((title, index) => (
            <button
              key={title}
              type='button'
              aria-current={pageIndex === index ? 'page' : undefined}
              onClick={() => setPageIndex(index)}
            >
              {title}
            </button>
          ))}
        </nav>
        <p role='status'>
          Page {pageIndex + 1} of {pages.length} · Last trigger:{' '}
          {lastTrigger ?? 'none'} · Last completed: {completedPage ?? 'none'}
        </p>
      </div>
    </div>
  )
}
