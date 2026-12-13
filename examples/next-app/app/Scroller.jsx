'use client'

import FullPage from 'react-full-page-scroller'

export default function Scroller({ children }) {
  return (
    <FullPage
      preservePageChildren
      accessibleNavigation
      pageNav={[{ title: 'Welcome' }, { title: 'About' }]}
    >
      {children}
    </FullPage>
  )
}
