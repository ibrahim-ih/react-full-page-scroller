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
    {navButtons.map((buttonInfo) => {
      if (accessibleNavigation) {
        if (buttonInfo.title.trim().length === 0) {
          throw new Error('Navigation titles must not contain only whitespace')
        }
        return (
          <button
            type='button'
            className={buttonInfo.className || 'page-nav-button'}
            onClick={() => goToPage(buttonInfo.index)}
            style={buttonInfo.style}
            aria-current={buttonInfo.index === activePage ? 'page' : undefined}
            key={buttonInfo.index}
          >
            {buttonInfo.title}
          </button>
        )
      }

      return (
        <div
          className={buttonInfo.className || 'page-nav-button'}
          onClick={() => goToPage(buttonInfo.index)}
          style={buttonInfo.style}
          key={buttonInfo.index}
        >
          {buttonInfo.title}
        </div>
      )
    })}
  </div>
)

export default PageNav
