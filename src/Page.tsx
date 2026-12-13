import React from 'react'
import type { PageNavItem } from './types'

export interface PageProps {
  children?: React.ReactNode
  pageNav?: PageNavItem[] | null
  style?: React.CSSProperties
  preservePageChildren?: boolean
  normalFlow?: boolean
}

interface PageContentProps {
  children?: React.ReactNode
  className?: string
  style?: React.CSSProperties
}

const Page = ({
  children,
  style,
  preservePageChildren = false,
  normalFlow = false
}: PageProps): React.ReactElement => {
  const { height, width, ...cleanedStyle } = style || {}
  const content = React.isValidElement<PageContentProps>(children)
    ? children
    : null
  const pageStyle: React.CSSProperties = {
    ...(normalFlow
      ? { height: 'auto', minHeight: '100vh', width: '100%' }
      : { height: '100vh', width: '100vw' }),
    ...cleanedStyle
  }

  if (preservePageChildren) {
    return <div style={pageStyle}>{children}</div>
  }

  return (
    <div
      className={content?.props.className}
      style={{ ...content?.props.style, ...pageStyle }}
    >
      {content ? content.props.children : children}
    </div>
  )
}

export default Page
