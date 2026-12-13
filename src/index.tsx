import React from 'react'
import Page from './Page'
import PageIndicator from './PageIndicator'
import PageNav from './PageNav'
import PageScroller from './PageScroller'
import type { PageNavItem } from './types'

export type { PageNavItem } from './types'

export interface FullPageProps {
  children?: React.ReactNode
  pageNav?: PageNavItem[] | null
  indicatorStyle?: React.CSSProperties
  indicatorStyleActive?: React.CSSProperties
  scrollLockDuration?: number
  preservePageChildren?: boolean
}

export const FullPage = ({
  children = null,
  pageNav: pageNavProp,
  indicatorStyle = {
    height: '100vh',
    position: 'fixed',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center'
  },
  indicatorStyleActive = { backgroundColor: '#fff' },
  scrollLockDuration,
  preservePageChildren = false
}: FullPageProps): React.ReactElement | null => {
  const pageNav = pageNavProp ?? []

  return (
    <PageScroller
      style={{ display: 'flex', flexDirection: 'column' }}
      scrollLockDuration={scrollLockDuration}
    >
      {pageNav.length > 0 && <PageNav />}
      <PageIndicator
        indicatorStyle={indicatorStyle}
        indicatorStyleActive={indicatorStyleActive}
      />
      {React.Children.toArray(children).map((child, id) => (
        <Page
          key={
            React.isValidElement(child) ? child.key : `react-full-page-${id}`
          }
          pageNav={pageNav}
          preservePageChildren={preservePageChildren}
        >
          {child}
        </Page>
      ))}
    </PageScroller>
  )
}

export default FullPage
