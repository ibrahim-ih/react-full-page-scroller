'use client'

import FullPage from 'react-full-page-scroller'

const pageNav = [
  { id: 1, title: 'Introduction' },
  { id: 2, title: 'Details' }
]

export default function SectionScroller({ children }) {
  return (
    <FullPage
      dynamicViewport
      realignOnResize
      accessibleNavigation
      keyboardNavigation
      keyboardNavigationLabel='Sections'
      pageNav={pageNav}
    >
      {children}
      <section>
        <h2>Details page</h2>
        <p>Navigation is handled by the hydrated client component.</p>
      </section>
    </FullPage>
  )
}
