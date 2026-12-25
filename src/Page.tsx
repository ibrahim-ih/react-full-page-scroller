import React from 'react'
import type { PageNavItem } from './types'

export interface PageProps {
  children?: React.ReactNode
  pageNav?: PageNavItem[] | null
  sectionId?: string
  focusLabel?: string
  style?: React.CSSProperties
  preservePageChildren?: boolean
  viewportHeight?: string
  normalFlow?: boolean
  horizontal?: boolean
}

interface PageContentProps {
  children?: React.ReactNode
  className?: string
  style?: React.CSSProperties
}

const Page = ({
  children,
  sectionId,
  focusLabel,
  style,
  preservePageChildren = false,
  viewportHeight = '100vh',
  horizontal,
  normalFlow = false
}: PageProps): React.ReactElement => {
  const { height, width, ...cleanedStyle } = style || {}
  const content =
    !preservePageChildren && React.isValidElement<PageContentProps>(children)
      ? children
      : null
  const pageStyle: React.CSSProperties = {
    ...(normalFlow
      ? { height: 'auto', minHeight: viewportHeight, width: '100%' }
      : {
          ...(horizontal && { flex: '0 0 100%' }),
          height: viewportHeight,
          width: viewportHeight === '100%' ? '100%' : '100vw'
        }),
    ...cleanedStyle
  }

  return (
    <div
      id={sectionId}
      role={focusLabel ? 'group' : undefined}
      aria-label={focusLabel}
      tabIndex={focusLabel ? -1 : undefined}
      className={content?.props.className}
      style={{ ...content?.props.style, ...pageStyle }}
    >
      {content ? content.props.children : children}
    </div>
  )
}

export default React.memo(Page)
