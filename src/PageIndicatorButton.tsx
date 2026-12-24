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
  height: '8px',
  width: '8px',
  margin: '10px',
  borderRadius: '4px',
  backgroundColor: 'white',
  transition: 'width 500ms ease'
}

const PageIndicatorButton = ({
  goToPage = () => {},
  pageIndex = 1,
  active = false,
  indicatorStyle = defaultIndicatorStyle,
  indicatorStyleActive = { width: '20px' },
  accessibleNavigation = false,
  label
}: PageIndicatorButtonProps): React.ReactElement => {
  const style = active
    ? { ...indicatorStyle, ...indicatorStyleActive }
    : indicatorStyle

  if (accessibleNavigation) {
    return (
      <button
        type='button'
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        style={{ border: 0, padding: 0, ...style }}
        onClick={() => goToPage(pageIndex)}
      />
    )
  }

  return <div style={style} onClick={() => goToPage(pageIndex)} />
}

export default PageIndicatorButton
