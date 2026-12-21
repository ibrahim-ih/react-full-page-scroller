import type React from 'react'

export interface PageNavItem {
  /** @deprecated Retained for compatibility; navigation uses array position. */
  id?: number
  title: string
  className?: string
  style?: React.CSSProperties
}

export type ResponsiveMode = 'fullpage' | 'flow' | 'breakpoint'

export type PageChangeTrigger =
  | 'wheel'
  | 'touch'
  | 'keyboard'
  | 'navigation'
  | 'imperative'
  | 'scroll'
  | 'controlled'
  | 'children'
  | 'history'

export interface PageChangeEvent {
  previousIndex: number
  nextIndex: number
  trigger: PageChangeTrigger
}

export type PageIndexChangeHandler = (
  pageIndex: number,
  event: PageChangeEvent
) => void

export interface FullPageHandle {
  goToPage: (pageIndex: number) => boolean
  next?: () => boolean
  prev?: () => boolean
  /** Zero-based committed index, or -1 when there are no pages. */
  getCurrentPage?: () => number
  getTotalPages?: () => number
}

/** All methods provided by FullPage starting in 0.4.0. */
export type FullPageNavigationHandle = Required<FullPageHandle>
