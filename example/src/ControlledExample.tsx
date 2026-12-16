import React, { useState } from 'react'
import { FullPage, type PageChangeTrigger } from 'react-full-page-scroller'

const pages = ['Introduction', 'How it works', 'Next steps']

function CustomPage({ title }: { title: string }): React.ReactElement {
  const [count, setCount] = useState(0)

  return (
    <div className='demo-page page-navigation'>
      <section className='page-content section-copy'>
        <span className='eyebrow'>CUSTOM COMPONENT · UNRELEASED</span>
        <h2>{title}</h2>
        <p>
          <code>preservePageChildren</code> renders this component with its
          props and state. It is not available in npm version 0.2.1.
        </p>
        <button
          className='copy-button'
          type='button'
          onClick={() => setCount((value) => value + 1)}
        >
          Count: {count}
        </button>
        <p>Navigate away and back to see the component keep its state.</p>
      </section>
    </div>
  )
}

export default function ControlledExample(): React.ReactElement {
  const [pageIndex, setPageIndex] = useState(0)
  const [lastTrigger, setLastTrigger] = useState<PageChangeTrigger | null>(null)

  return (
    <div className='controlled-example'>
      <FullPage
        pageIndex={pageIndex}
        onPageIndexChange={setPageIndex}
        onAfterPageChange={(event) => setLastTrigger(event.trigger)}
        showPageNav={false}
        showPageIndicators={false}
        keyboardNavigation
        keyboardNavigationLabel='Controlled example pages'
        preservePageChildren
      >
        <div className='demo-page'>
          <main className='page-content section-copy'>
            <span className='eyebrow'>CONTROLLED STATE · UNRELEASED</span>
            <h1>
              React controls <span>the page.</span>
            </h1>
            <p>
              This example uses <code>pageIndex</code> and{' '}
              <code>onPageIndexChange</code>, which are not available in npm
              version 0.2.1.
            </p>
            <p>
              Use the buttons below, scroll, or focus the page area and use the
              arrow keys. The parent keeps the selected index in state.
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
          {lastTrigger ?? 'none'}
        </p>
      </div>
    </div>
  )
}
