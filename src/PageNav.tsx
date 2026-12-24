import { validateLabel } from './validateLabel'
import React from 'react'

export interface NavButton {
  index: number
  title: string
  className?: string | null
  style?: React.CSSProperties
}

export interface PageNavProps {
  goToPage?: (index: number) => void
  navButtons?: NavButton[]
  activePage?: number
  accessibleNavigation?: boolean
  className?: string
  style?: React.CSSProperties
}

const PageNav = ({
  goToPage = () => {},
  navButtons = [],
  activePage = 0,
  accessibleNavigation = false,
  className,
  style
}: PageNavProps): React.ReactElement => (
  <div className={className ?? 'page-nav'} style={style}>
    {navButtons.map(({ index, title, className, style }) => {
      if (accessibleNavigation) validateLabel(title, 'Navigation titles')
      const Control = accessibleNavigation ? 'button' : 'div'
      return (
        <Control
          key={index}
          type={accessibleNavigation ? 'button' : undefined}
          className={className || 'page-nav-button'}
          style={style}
          onClick={() => goToPage(index)}
          aria-current={
            accessibleNavigation && index === activePage ? 'page' : undefined
          }
        >
          {title}
        </Control>
      )
    })}
  </div>
)

export default PageNav
