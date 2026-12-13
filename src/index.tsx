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
  keyboardNavigation?: boolean
  keyboardNavigationLabel?: string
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
  preservePageChildren = false,
  keyboardNavigation = false,
  keyboardNavigationLabel = 'Full page navigation'
}: FullPageProps): React.ReactElement | null => {
  const pageNav = pageNavProp ?? []

  if (
    keyboardNavigation &&
    (typeof keyboardNavigationLabel !== 'string' ||
      keyboardNavigationLabel.trim().length === 0)
  ) {
    throw new Error('keyboardNavigationLabel must be a non-empty string')
  }

  return (
    <PageScroller
      style={{
        display: 'flex',
        flexDirection: 'column',
        outlineOffset: keyboardNavigation ? '-3px' : undefined
      }}
      scrollLockDuration={scrollLockDuration}
      keyboardNavigation={keyboardNavigation}
      tabIndex={keyboardNavigation ? 0 : undefined}
      role={keyboardNavigation ? 'region' : undefined}
      aria-label={keyboardNavigation ? keyboardNavigationLabel : undefined}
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
