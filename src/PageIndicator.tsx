import { validateLabel } from './validateLabel'
import React from 'react'
import { reducedMotionQuery } from './helper'
import PageIndicatorButton, {
  defaultIndicatorStyle
} from './PageIndicatorButton'

export interface IndicatorStyle {
  indicatorStyle?: React.CSSProperties
  indicatorStyleActive?: React.CSSProperties
}

export interface PageIndicatorProps extends IndicatorStyle {
  viewportHeight?: string
  pageCount?: number
  activePage?: number
  goToPage?: (index: number) => void
  className?: string
  containerStyle?: React.CSSProperties
  style?: React.CSSProperties
  accessibleNavigation?: boolean
  getPageIndicatorLabel?: (pageNumber: number) => string
  respectReducedMotion?: boolean
}

const accessibleStyle = {
  height: 24,
  width: 24,
  margin: 10,
  borderRadius: 12,
  backgroundColor: '#fff',
  boxShadow: '0 0 0 1px #fff, 0 0 0 2px #000'
}

const PageIndicator = ({
  viewportHeight = '100vh',
  pageCount = 1,
  activePage = 0,
  goToPage,
  className,
  containerStyle,
  style,
  indicatorStyle,
  indicatorStyleActive,
  accessibleNavigation,
  getPageIndicatorLabel = (pageNumber) => `Go to page ${pageNumber}`,
  respectReducedMotion
}: PageIndicatorProps): React.ReactElement => {
  const [prefersReducedMotion, setPrefersReducedMotion] = React.useState(false)

  React.useEffect(() => {
    const mediaQuery = respectReducedMotion && reducedMotionQuery()
    setPrefersReducedMotion(!!mediaQuery && mediaQuery.matches)
    if (!mediaQuery) return

    const updatePreference = (event: MediaQueryListEvent) =>
      setPrefersReducedMotion(event.matches)

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', updatePreference)
      return () => mediaQuery.removeEventListener('change', updatePreference)
    }

    mediaQuery.addListener?.(updatePreference)
    return () => mediaQuery.removeListener?.(updatePreference)
  }, [respectReducedMotion])

  const resolvedIndicatorStyle =
    indicatorStyle ??
    (accessibleNavigation
      ? accessibleStyle
      : prefersReducedMotion
        ? { ...defaultIndicatorStyle, transition: 'none' }
        : defaultIndicatorStyle)
  const resolvedActiveStyle =
    indicatorStyleActive ??
    (accessibleNavigation
      ? { width: 40 }
      : indicatorStyle
        ? { backgroundColor: '#fff' }
        : undefined)

  const pageIndicatorStyle: React.CSSProperties = {
    ...style,
    height: viewportHeight,
    position: 'fixed',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    ...containerStyle
  }

  return (
    <div className={className} style={pageIndicatorStyle}>
      {Array.from({ length: pageCount }, (_, index) => {
        const label = accessibleNavigation
          ? getPageIndicatorLabel(index + 1)
          : undefined
        if (accessibleNavigation) validateLabel(label, 'getPageIndicatorLabel')
        return (
          <PageIndicatorButton
            active={index === activePage}
            pageIndex={index}
            goToPage={goToPage}
            key={index}
            indicatorStyle={resolvedIndicatorStyle}
            indicatorStyleActive={resolvedActiveStyle}
            accessibleNavigation={accessibleNavigation}
            label={label}
          />
        )
      })}
    </div>
  )
}

export default PageIndicator
