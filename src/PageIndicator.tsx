import React from 'react'
import PageIndicatorButton from './PageIndicatorButton'

export interface IndicatorStyle {
  indicatorStyle?: React.CSSProperties
  indicatorStyleActive?: React.CSSProperties
}

export interface PageIndicatorProps extends IndicatorStyle {
  pageCount?: number
  activePage?: number
  goToPage?: (index: number) => void
  className?: string
  containerStyle?: React.CSSProperties
  style?: React.CSSProperties
  accessibleNavigation?: boolean
  getPageIndicatorLabel?: (pageNumber: number) => string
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
  pageCount = 1,
  activePage = 0,
  goToPage = () => {},
  className,
  containerStyle,
  style = {},
  indicatorStyle = defaultIndicatorStyle,
  indicatorStyleActive = { width: '20px' },
  accessibleNavigation = false,
  getPageIndicatorLabel = (pageNumber) => `Go to page ${pageNumber}`
}: PageIndicatorProps): React.ReactElement => {
  const pageIndicatorStyle: React.CSSProperties = {
    ...style,
    height: '100vh',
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
            indicatorStyle={indicatorStyle}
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
