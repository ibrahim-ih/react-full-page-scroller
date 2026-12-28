import { validateLabel } from './validateLabel'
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
  onScrollProgress?: (progress: number) => void
  scrollDuration?: number
  scrollEasing?: (progress: number) => number
  horizontal?: boolean
  loop?: boolean
  scrollContainer?: boolean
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
  focusOnPageChange?: boolean
  announcePageChanges?: boolean
  getPageLabel?: (pageNumber: number, totalPages: number) => string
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
      children,
      pageNav,
      showPageNav = true,
      showPageIndicators = true,
      pageNavContainerClassName,
      pageNavContainerStyle,
      pageIndicatorsContainerClassName,
      pageIndicatorsContainerStyle,
      indicatorStyle,
      indicatorStyleActive,
      preservePageChildren,
      keyboardNavigationLabel = 'Full page navigation',
      accessibleNavigation,
      getPageIndicatorLabel,
      ...scrollerProps
    },
    ref
  ) => {
    const {
      sectionIds,
      keyboardNavigation,
      respectReducedMotion,
      scrollContainer: panel = false,
      horizontal
    } = scrollerProps
    const scrollContainer = panel || !!horizontal
    const pageScrollerRef = React.useRef<PageScroller>(null)
    const navigationHandle = React.useMemo<FullPageNavigationHandle>(() => {
      const moveBy = (direction: -1 | 1) =>
        pageScrollerRef.current?.moveBy(direction) ?? false
      return {
        goToPage: (index) => pageScrollerRef.current?.goToPage(index) ?? false,
        next: () => moveBy(1),
        prev: () => moveBy(-1),
        getCurrentPage: () => pageScrollerRef.current?.getCurrentPage() ?? -1,
        getTotalPages: () => pageScrollerRef.current?.getTotalPages() ?? 0
      }
    }, [])

    React.useImperativeHandle(ref, () => navigationHandle, [navigationHandle])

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

    if (keyboardNavigation)
      validateLabel(keyboardNavigationLabel, 'keyboardNavigationLabel')
    return (
      <PageScroller
        {...scrollerProps}
        key={horizontal ? 2 : Number(panel)}
        // Keep internal wrapper attributes private even for untyped callers.
        className={undefined}
        onKeyDown={undefined}
        ref={pageScrollerRef}
        navigationHandle={navigationHandle}
        style={{
          ...(scrollContainer
            ? {
                height: '100%',
                position: 'relative',
                overflowY: 'auto',
                overscrollBehaviorY: 'contain'
              }
            : { display: 'flex', flexDirection: 'column' }),
          outlineOffset: keyboardNavigation ? '-3px' : undefined
        }}
        tabIndex={keyboardNavigation ? 0 : undefined}
        role={keyboardNavigation ? 'region' : undefined}
        aria-label={keyboardNavigation ? keyboardNavigationLabel : undefined}
      >
        {showPageNav && !!pageNav?.length && (
          <PageNav
            accessibleNavigation={accessibleNavigation}
            className={pageNavContainerClassName}
            style={
              scrollContainer
                ? { position: 'absolute', top: 0, ...pageNavContainerStyle }
                : pageNavContainerStyle
            }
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
            containerStyle={
              scrollContainer
                ? {
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    ...pageIndicatorsContainerStyle
                  }
                : pageIndicatorsContainerStyle
            }
          />
        )}
        {React.Children.toArray(children).map((child, id) => (
          <Page
            key={
              React.isValidElement(child) ? child.key : `react-full-page-${id}`
            }
            sectionId={sectionIds?.[id]}
            pageNav={showPageNav ? pageNav : undefined}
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
