import React from 'react'
import Page from './Page'
import PageIndicator from './PageIndicator'
import PageNav from './PageNav'
import PageScroller from './PageScroller'
import type { PageNavItem, ResponsiveMode } from './types'

export type { PageNavItem, ResponsiveMode } from './types'

export interface FullPageProps {
  children?: React.ReactNode
  pageNav?: PageNavItem[] | null
  indicatorStyle?: React.CSSProperties
  indicatorStyleActive?: React.CSSProperties
  scrollLockDuration?: number
  automaticScrolling?: boolean
  responsiveMode?: ResponsiveMode
  responsiveBreakpoint?: number
  preservePageChildren?: boolean
  preserveActivePage?: boolean
  keyboardNavigation?: boolean
  keyboardNavigationLabel?: string
  accessibleNavigation?: boolean
  getPageIndicatorLabel?: (pageNumber: number) => string
  respectReducedMotion?: boolean
  realignOnResize?: boolean
}

export const FullPage = ({
  children = null,
  pageNav: pageNavProp,
  indicatorStyle,
  indicatorStyleActive,
  scrollLockDuration,
  automaticScrolling = true,
  responsiveMode = 'fullpage',
  responsiveBreakpoint,
  preservePageChildren = false,
  preserveActivePage = false,
  keyboardNavigation = false,
  keyboardNavigationLabel = 'Full page navigation',
  accessibleNavigation = false,
  getPageIndicatorLabel,
  respectReducedMotion = false,
  realignOnResize = false
}: FullPageProps): React.ReactElement | null => {
  const pageNav = pageNavProp ?? []
  const resolvedIndicatorStyle: React.CSSProperties | undefined =
    indicatorStyle === undefined
      ? accessibleNavigation
        ? {
            height: '24px',
            width: '24px',
            margin: '10px',
            borderRadius: '12px',
            backgroundColor: '#fff',
            boxShadow: '0 0 0 1px #fff, 0 0 0 2px #000'
          }
        : {
            height: '100vh',
            position: 'fixed',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center'
          }
      : indicatorStyle
  const resolvedIndicatorStyleActive =
    indicatorStyleActive === undefined
      ? accessibleNavigation
        ? { width: '40px' }
        : { backgroundColor: '#fff' }
      : indicatorStyleActive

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
      automaticScrolling={automaticScrolling}
      responsiveMode={responsiveMode}
      responsiveBreakpoint={responsiveBreakpoint}
      preserveActivePage={preserveActivePage}
      keyboardNavigation={keyboardNavigation}
      respectReducedMotion={respectReducedMotion}
      realignOnResize={realignOnResize}
      tabIndex={keyboardNavigation ? 0 : undefined}
      role={keyboardNavigation ? 'region' : undefined}
      aria-label={keyboardNavigation ? keyboardNavigationLabel : undefined}
    >
      {pageNav.length > 0 && (
        <PageNav accessibleNavigation={accessibleNavigation} />
      )}
      <PageIndicator
        indicatorStyle={resolvedIndicatorStyle}
        indicatorStyleActive={resolvedIndicatorStyleActive}
        accessibleNavigation={accessibleNavigation}
        getPageIndicatorLabel={getPageIndicatorLabel}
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
