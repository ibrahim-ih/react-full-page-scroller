/** @jsxRuntime automatic */

export interface NavigationControlsProps {
  previousLabel?: string
  nextLabel?: string
  /** @internal Supplied by FullPage. */
  activePage?: number
  /** @internal Supplied by FullPage. */
  pageCount?: number
  /** @internal Supplied by FullPage. */
  loop?: boolean
  /** @internal Supplied by FullPage. */
  local?: boolean
  /** @internal Supplied by FullPage. */
  goToPage?: (index: number) => void
}

export function NavigationControls({
  previousLabel = 'Previous page',
  nextLabel = 'Next page',
  activePage = 0,
  pageCount = 0,
  loop,
  local,
  goToPage
}: NavigationControlsProps) {
  if (!previousLabel.trim() || !nextLabel.trim()) {
    throw new TypeError('Navigation controls require non-empty labels')
  }
  const last = pageCount - 1
  return (
    <div
      style={{
        position: local ? 'absolute' : 'fixed',
        bottom: 0,
        insetInlineStart: 0
      }}
    >
      <button
        type='button'
        disabled={last < 1 || (!loop && activePage === 0)}
        onClick={() => goToPage?.(activePage === 0 ? last : activePage - 1)}
      >
        {previousLabel}
      </button>
      <button
        type='button'
        disabled={last < 1 || (!loop && activePage === last)}
        onClick={() => goToPage?.(activePage === last ? 0 : activePage + 1)}
      >
        {nextLabel}
      </button>
    </div>
  )
}
