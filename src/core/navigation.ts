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
  let low = 0
  let high = normalFlow ? count : count - 1
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    const top = pageTop(middle)
    if (normalFlow ? top <= scrollY : top < scrollY) low = middle + 1
    else high = middle
  }

  // Flow uses the last section that has started. Full page mode selects
  // the nearest offset, preferring the later page at an exact midpoint.
  if (normalFlow) return Math.max(0, low - 1)
  if (
    low > 0 &&
    Math.abs(scrollY - pageTop(low - 1)) < Math.abs(scrollY - pageTop(low))
  ) {
    return low - 1
  }
  return low
}
