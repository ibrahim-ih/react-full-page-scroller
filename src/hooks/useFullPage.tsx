import React from 'react'
import type { FullPageNavigationHandle } from '../types'

type Commands = Pick<FullPageNavigationHandle, 'next' | 'prev' | 'goToPage'>

interface NavigationState {
  pageIndex: number
  totalPages: number
  isTransitioning: boolean
}

export interface UseFullPageResult extends NavigationState, Commands {
  isFirstPage: boolean
  isLastPage: boolean
}

const FullPageContext = React.createContext<UseFullPageResult | null>(null)

export function useFullPage(): UseFullPageResult {
  const value = React.useContext(FullPageContext)
  if (value === null) {
    throw new Error('useFullPage must be used inside <FullPage>')
  }
  return value
}

export function FullPageProvider({
  pageIndex,
  totalPages,
  isTransitioning,
  commands,
  children
}: NavigationState & {
  commands: Commands
  children: React.ReactNode
}): React.ReactElement {
  // Native scroll events also update pixel offsets. Only publish page changes
  // and animation boundaries to consumers.
  const value = React.useMemo<UseFullPageResult>(
    () => ({
      pageIndex,
      totalPages,
      isFirstPage: pageIndex === 0,
      isLastPage: pageIndex >= 0 && pageIndex === totalPages - 1,
      isTransitioning,
      next: commands.next,
      prev: commands.prev,
      goToPage: commands.goToPage
    }),
    [pageIndex, totalPages, isTransitioning, commands]
  )

  return (
    <FullPageContext.Provider value={value}>
      {children}
    </FullPageContext.Provider>
  )
}
