import React from 'react'
import Page from './Page'
import PageIndicator from './PageIndicator'
import PageNav from './PageNav'
import PageScroller from './PageScroller'
import type {
  FullPageHandle,
  FullPageNavigationHandle,
  PageChangeEvent,
  PageIndexChangeHandler,
  PageNavItem,
  ResponsiveMode
} from './types'

export { useFullPage, type UseFullPageResult } from './hooks/useFullPage'

export type {
  FullPageHandle,
  FullPageNavigationHandle,
  PageChangeEvent,
  PageChangeTrigger,
  PageIndexChangeHandler,
  PageNavItem,
  ResponsiveMode
} from './types'

export interface FullPageProps {
  children?: React.ReactNode
  pageNav?: PageNavItem[] | null
  sectionIds?: string[]
  syncHash?: boolean
  showPageNav?: boolean
  showPageIndicators?: boolean
  pageNavContainerClassName?: string
  pageNavContainerStyle?: React.CSSProperties
  pageIndicatorsContainerClassName?: string
  pageIndicatorsContainerStyle?: React.CSSProperties
  indicatorStyle?: React.CSSProperties
  indicatorStyleActive?: React.CSSProperties
  scrollLockDuration?: number
  scrollDuration?: number
  wheelThreshold?: number
  touchThreshold?: number
  automaticScrolling?: boolean
  responsiveMode?: ResponsiveMode
  responsiveBreakpoint?: number
  pageIndex?: number
  initialPageIndex?: number
  onPageIndexChange?: PageIndexChangeHandler
  onBeforePageChange?: (event: PageChangeEvent) => boolean | void
  onAfterPageChange?: (event: PageChangeEvent) => void
  onTransitionEnd?: (event: PageChangeEvent) => void
  preservePageChildren?: boolean
  preserveActivePage?: boolean
  keyboardNavigation?: boolean
  keyboardNavigationLabel?: string
  accessibleNavigation?: boolean
  getPageIndicatorLabel?: (pageNumber: number) => string
  respectReducedMotion?: boolean
  dynamicViewport?: boolean
  realignOnResize?: boolean
}

type FullPageComponent = {
  (
    props: FullPageProps & React.RefAttributes<FullPageHandle>
  ): React.ReactElement | null
  readonly $$typeof: symbol
  displayName?: string
}

// React 19 widens exotic component calls to ReactNode; FullPage always returns an element.
export const FullPage = React.forwardRef<FullPageHandle, FullPageProps>(
  (
    {
      children = null,
      pageNav: pageNavProp,
      sectionIds,
      syncHash = false,
      showPageNav = true,
      showPageIndicators = true,
      pageNavContainerClassName,
      pageNavContainerStyle,
      pageIndicatorsContainerClassName,
      pageIndicatorsContainerStyle,
      indicatorStyle,
      indicatorStyleActive,
      scrollLockDuration,
      scrollDuration,
      wheelThreshold,
      touchThreshold,
      automaticScrolling = true,
      responsiveMode = 'fullpage',
      responsiveBreakpoint,
      pageIndex,
      initialPageIndex,
      onPageIndexChange,
      onBeforePageChange,
      onAfterPageChange,
      onTransitionEnd,
      preservePageChildren = false,
      preserveActivePage = false,
      keyboardNavigation = false,
      keyboardNavigationLabel = 'Full page navigation',
      accessibleNavigation = false,
      getPageIndicatorLabel,
      respectReducedMotion = false,
      dynamicViewport,
      realignOnResize = false
    },
    ref
  ) => {
    const pageScrollerRef = React.useRef<PageScroller>(null)
    const navigationHandle = React.useMemo<FullPageNavigationHandle>(() => {
      const goToPage = (index: number) =>
        pageScrollerRef.current?.goToPage(index) ?? false
      const getTotalPages = () => pageScrollerRef.current?.getTotalPages() ?? 0
      const getCurrentPage = () =>
        pageScrollerRef.current?.getCurrentPage() ?? -1
      return {
        goToPage,
        next: () => goToPage(getCurrentPage() + 1),
        prev: () => goToPage(getCurrentPage() - 1),
        getCurrentPage,
        getTotalPages
      }
    }, [])

    React.useImperativeHandle(ref, () => navigationHandle, [navigationHandle])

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
          : undefined
        : indicatorStyle
    const resolvedIndicatorStyleActive =
      indicatorStyleActive === undefined
        ? accessibleNavigation
          ? { width: '40px' }
          : indicatorStyle === undefined
            ? undefined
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
        ref={pageScrollerRef}
        navigationHandle={navigationHandle}
        style={{
          display: 'flex',
          flexDirection: 'column',
          outlineOffset: keyboardNavigation ? '-3px' : undefined
        }}
        scrollLockDuration={scrollLockDuration}
        scrollDuration={scrollDuration}
        wheelThreshold={wheelThreshold}
        touchThreshold={touchThreshold}
        automaticScrolling={automaticScrolling}
        responsiveMode={responsiveMode}
        responsiveBreakpoint={responsiveBreakpoint}
        pageIndex={pageIndex}
        initialPageIndex={initialPageIndex}
        sectionIds={sectionIds}
        syncHash={syncHash}
        onPageIndexChange={onPageIndexChange}
        onBeforePageChange={onBeforePageChange}
        onAfterPageChange={onAfterPageChange}
        onTransitionEnd={onTransitionEnd}
        preserveActivePage={preserveActivePage}
        keyboardNavigation={keyboardNavigation}
        respectReducedMotion={respectReducedMotion}
        dynamicViewport={dynamicViewport}
        realignOnResize={realignOnResize}
        tabIndex={keyboardNavigation ? 0 : undefined}
        role={keyboardNavigation ? 'region' : undefined}
        aria-label={keyboardNavigation ? keyboardNavigationLabel : undefined}
      >
        {showPageNav && pageNav.length > 0 && (
          <PageNav
            accessibleNavigation={accessibleNavigation}
            className={pageNavContainerClassName}
            style={pageNavContainerStyle}
          />
        )}
        {showPageIndicators && (
          <PageIndicator
            indicatorStyle={resolvedIndicatorStyle}
            indicatorStyleActive={resolvedIndicatorStyleActive}
            accessibleNavigation={accessibleNavigation}
            getPageIndicatorLabel={getPageIndicatorLabel}
            respectReducedMotion={respectReducedMotion}
            className={pageIndicatorsContainerClassName}
            containerStyle={pageIndicatorsContainerStyle}
          />
        )}
        {React.Children.toArray(children).map((child, id) => (
          <Page
            key={
              React.isValidElement(child) ? child.key : `react-full-page-${id}`
            }
            sectionId={sectionIds?.[id]}
            pageNav={pageNav}
            preservePageChildren={preservePageChildren}
          >
            {child}
          </Page>
        ))}
      </PageScroller>
    )
  }
) as FullPageComponent

FullPage.displayName = 'FullPage'

export default FullPage
