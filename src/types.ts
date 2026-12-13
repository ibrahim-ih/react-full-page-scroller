import type React from 'react'

export interface PageNavItem {
  /** @deprecated Retained for compatibility; navigation uses array position. */
  id?: number
  title: string
  className?: string
  style?: React.CSSProperties
}

export type ResponsiveMode = 'fullpage' | 'flow' | 'breakpoint'
