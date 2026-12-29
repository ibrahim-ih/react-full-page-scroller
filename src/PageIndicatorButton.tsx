import React from 'react'

export interface PageIndicatorButtonProps {
  goToPage?: (index: number) => void
  pageIndex?: number
  active?: boolean
  indicatorStyle?: React.CSSProperties
  indicatorStyleActive?: React.CSSProperties
  accessibleNavigation?: boolean
  label?: string
}

export const defaultIndicatorStyle: React.CSSProperties = {
  height: 8,
  width: 8,
  margin: 10,
  borderRadius: 4,
  backgroundColor: 'white',
  transition: 'width 500ms ease'
}

const PageIndicatorButton = ({
  goToPage,
  pageIndex = 1,
  active,
  indicatorStyle = defaultIndicatorStyle,
  indicatorStyleActive = { width: 20 },
  accessibleNavigation,
  label
}: PageIndicatorButtonProps): React.ReactElement => {
  const style = active
    ? { ...indicatorStyle, ...indicatorStyleActive }
    : indicatorStyle

  const Control = accessibleNavigation ? 'button' : 'div'
  return (
    <Control
      type={accessibleNavigation ? 'button' : undefined}
      aria-label={accessibleNavigation ? label : undefined}
      aria-current={accessibleNavigation && active ? 'page' : undefined}
      style={accessibleNavigation ? { border: 0, padding: 0, ...style } : style}
      onClick={() => goToPage?.(pageIndex)}
    />
  )
}

export default PageIndicatorButton
