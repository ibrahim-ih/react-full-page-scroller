import React from 'react'
import PageIndicatorButton from './PageIndicatorButton'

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

const defaultIndicatorStyle: React.CSSProperties = {
  height: '8px',
  width: '8px',
  margin: '10px',
  borderRadius: '4px',
  backgroundColor: 'white',
  transition: 'width 500ms ease'
}

const PageIndicator = ({
  viewportHeight = '100vh',
  pageCount = 1,
  activePage = 0,
  goToPage = () => {},
  className,
  containerStyle,
  style = {},
  indicatorStyle,
  indicatorStyleActive = { width: '20px' },
  accessibleNavigation = false,
  getPageIndicatorLabel = (pageNumber) => `Go to page ${pageNumber}`,
  respectReducedMotion = false
}: PageIndicatorProps): React.ReactElement => {
  const [prefersReducedMotion, setPrefersReducedMotion] = React.useState(false)

  React.useEffect(() => {
    if (!respectReducedMotion || typeof window.matchMedia !== 'function') {
      setPrefersReducedMotion(false)
      return
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updatePreference = (event: MediaQueryListEvent): void => {
      setPrefersReducedMotion(event.matches)
    }

    setPrefersReducedMotion(mediaQuery.matches)

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', updatePreference)
      return () => mediaQuery.removeEventListener('change', updatePreference)
    }

    if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(updatePreference)
      return () => mediaQuery.removeListener(updatePreference)
    }
  }, [respectReducedMotion])

  const resolvedIndicatorStyle =
    indicatorStyle ??
    (prefersReducedMotion
      ? { ...defaultIndicatorStyle, transition: 'none' }
      : defaultIndicatorStyle)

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
        const active = index === activePage
        const label = accessibleNavigation
          ? getPageIndicatorLabel(index + 1)
          : undefined
        if (
          accessibleNavigation &&
          (typeof label !== 'string' || label.trim().length === 0)
        ) {
          throw new Error(
            'getPageIndicatorLabel must return a non-empty string'
          )
        }
        return (
          <PageIndicatorButton
            active={active}
            pageIndex={index}
            goToPage={goToPage}
            key={index}
            indicatorStyle={resolvedIndicatorStyle}
            indicatorStyleActive={indicatorStyleActive}
            accessibleNavigation={accessibleNavigation}
            label={label}
          />
        )
      })}
    </div>
  )
}

export default PageIndicator
