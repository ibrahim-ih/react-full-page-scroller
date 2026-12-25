import React, { useRef, useState } from 'react'
import {
  FullPage,
  type FullPageNavigationHandle
} from 'react-full-page-scroller'
import './panels.css'

function Panel({ horizontal = false }: { horizontal?: boolean }) {
  const steps = [
    horizontal
      ? [
          'Move sideways',
          'Swipe sideways or use the wheel. The vertical panel stays in place.'
        ]
      : [
          'Move down',
          'Scroll down or swipe up. The horizontal panel stays in place.'
        ],
    [
      'Measured progress',
      'Watch the bar below follow the viewport as you move between pages.'
    ],
    [
      'Page focus',
      'Try Previous. The button moves focus to the destination. Arrow keys keep focus on the panel.'
    ]
  ]
  const name = horizontal ? 'Horizontal' : 'Vertical'
  const pages = useRef<FullPageNavigationHandle>(null)
  const progress = useRef<HTMLProgressElement>(null)
  const [index, setIndex] = useState(0)

  return (
    <article
      className={horizontal ? 'panel sideways' : 'panel'}
      aria-label={name}
    >
      <header>
        <h2>{name}</h2>
        <span aria-hidden='true'>{horizontal ? '← →' : '↑ ↓'}</span>
      </header>
      <div className='panel-viewport'>
        <FullPage
          ref={pages}
          scrollContainer
          horizontal={horizontal}
          realignOnResize
          keyboardNavigation
          keyboardNavigationLabel={name + ' pages'}
          focusOnPageChange
          announcePageChanges
          getPageLabel={(number, total) =>
            name + ' page ' + number + ' of ' + total
          }
          respectReducedMotion
          scrollDuration={350}
          scrollLockDuration={400}
          showPageIndicators={false}
          onPageIndexChange={setIndex}
          onScrollProgress={(value) => {
            if (progress.current) progress.current.value = value
          }}
        >
          {steps.map(([title, detail], i) => (
            <section key={title} className='panel-slide'>
              <div>
                <span aria-hidden='true'>0{i + 1}</span>
                <h3>{title}</h3>
                <p>{detail}</p>
              </div>
            </section>
          ))}
        </FullPage>
      </div>
      <progress
        ref={progress}
        aria-label={name + ' progress'}
        value={0}
        max={1}
      />
      <footer>
        <button
          type='button'
          onClick={() => pages.current?.prev()}
          disabled={index === 0}
        >
          Previous
        </button>
        <span>
          {index + 1} / {steps.length}
        </span>
        <button
          type='button'
          onClick={() => pages.current?.next()}
          disabled={index === steps.length - 1}
        >
          Next
        </button>
      </footer>
    </article>
  )
}

export default function PanelExample() {
  return (
    <main className='panels'>
      <nav aria-label='Example links'>
        <a href='./'>← Main demo</a>
        <a href='./docs.html#preview'>API guide</a>
      </nav>
      <span className='eyebrow'>0.5.0 · DEVELOPMENT PREVIEW</span>
      <h1>
        Two panels. <span>Two directions.</span>
      </h1>
      <p className='lead'>
        Scroll, swipe or use the buttons. To navigate by keyboard, tab to a
        panel and use the arrows shown above it.
      </p>
      <div className='panel-grid'>
        <Panel />
        <Panel horizontal />
      </div>
    </main>
  )
}
