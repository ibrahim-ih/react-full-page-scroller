import React from 'react'
import type { PageNavItem } from './types'

export interface PageProps {
  children?: React.ReactNode
  pageNav?: PageNavItem[] | null
  sectionId?: string
  style?: React.CSSProperties
  preservePageChildren?: boolean
  viewportHeight?: string
  normalFlow?: boolean
}

interface PageContentProps {
  children?: React.ReactNode
  className?: string
  style?: React.CSSProperties
}

const Page = ({
  children,
  sectionId,
  style,
  preservePageChildren = false,
  viewportHeight = '100vh',
  normalFlow = false
}: PageProps): React.ReactElement => {
  const { height, width, ...cleanedStyle } = style || {}
  const content = React.isValidElement<PageContentProps>(children)
    ? children
    : null
  const pageStyle: React.CSSProperties = {
    ...(normalFlow
      ? { height: 'auto', minHeight: viewportHeight, width: '100%' }
      : { height: viewportHeight, width: '100vw' }),
    ...cleanedStyle
  }

  if (preservePageChildren) {
    return (
      <div id={sectionId} style={pageStyle}>
        {children}
      </div>
    )
  }

  return (
    <div
      id={sectionId}
      className={content?.props.className}
      style={{ ...content?.props.style, ...pageStyle }}
    >
      {content ? content.props.children : children}
    </div>
  )
}

export default Page
