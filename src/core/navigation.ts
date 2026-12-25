import type { PageChangeEvent, PageIndexChangeHandler } from '../types'

export interface NavigationProps {
  pageIndex?: number
  onPageIndexChange?: PageIndexChangeHandler
  onBeforePageChange?: (event: PageChangeEvent) => boolean | void
  onAfterPageChange?: (event: PageChangeEvent) => void
  onTransitionEnd?: (event: PageChangeEvent) => void
}

interface NavigationRequest {
  event: PageChangeEvent
  align: boolean
}

export function isPageIndex(index: number, count: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < count
}

// The owner supplies the current index on each request. Only the metadata
// needed to reconcile a delayed controlled update belongs to the engine.
export function createNavigationEngine() {
  let pending: NavigationRequest | null = null
  let notifying = false

  return {
    request(
      props: NavigationProps,
      count: number,
      event: PageChangeEvent,
      align: boolean,
      commit: (event: PageChangeEvent, align: boolean) => void
    ): boolean {
      const { previousIndex, nextIndex } = event
      if (
        !isPageIndex(nextIndex, count) ||
        nextIndex === previousIndex ||
        notifying
      ) {
        return false
      }
      if (props.onBeforePageChange?.(event) === false) return false

      if (props.pageIndex === undefined) {
        commit(event, align)
      } else {
        pending = { event, align }
        // Block synchronous reentry, but allow retries if the parent ignores us.
        notifying = true
        try {
          props.onPageIndexChange?.(nextIndex, event)
        } finally {
          notifying = false
        }
      }
      return true
    },

    clearPending(): void {
      pending = null
    },

    resolveControlled(
      previousIndex: number,
      nextIndex: number
    ): NavigationRequest {
      const request = pending
      pending = null
      return request?.event.nextIndex === nextIndex
        ? request
        : {
            event: { previousIndex, nextIndex, trigger: 'controlled' },
            align: true
          }
    }
  }
}

// Page offsets are ordered. Read only the offsets needed for the search.
export function pageAtScroll(
  count: number,
  scrollY: number,
  normalFlow: boolean,
  pageTop: (index: number) => number
): number {
  if (count < 2) return 0
  let low = 0
  let high = count
  let before = Infinity
  let after = Infinity
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    const distance = pageTop(middle) - scrollY
    if (normalFlow ? distance <= 0 : distance < 0) {
      low = middle + 1
      before = -distance
    } else {
      high = middle
      after = distance
    }
  }

  // The search already measured both neighbors. Full pages prefer the
  // later one on a tie, while flow selects the last section that started.
  return normalFlow || before < after ? Math.max(0, low - 1) : low
}
