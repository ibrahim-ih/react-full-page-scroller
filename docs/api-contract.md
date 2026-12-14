# 0.x API contract

## Compatibility and naming

The public API is the default and named `FullPage` exports, `FullPageProps`,
and `PageNavItem`. The [API reference](../README.md#api) describes the
currently implemented props, defaults, types and units. React remains a peer
dependency and the package remains MIT licensed.

Keep the existing `children`, `pageNav`, `indicatorStyle` and
`indicatorStyleActive` names. None has a confirmed spelling mistake that
justifies renaming it. Additions must be optional and preserve the 0.2.1
behavior unless explicitly opted into a different behavior.

`PageNavItem.id` remains an optional number for source compatibility, but is
deprecated: it is not read and must not be used to identify a page. Navigation
items map to pages by array position. Existing applications can keep passing
IDs; new code should omit them. Removing this field or assigning it meaning
requires a separately reviewed breaking change.

The opt-in `preservePageChildren` changes the DOM compared with 0.2.1: original
children render inside page wrappers instead of having only their children,
class and style copied. Check selectors, wrapper sizing and layout before
enabling it. Its default remains `false`. Existing default exports and default
DOM behavior are not changed by this contract.

## Proposed page control

The following contract is for the future work in
[#34](https://github.com/ibrahim-ih/react-full-page-scroller/issues/34); these
props and types are **not implemented yet**.

```ts
type PageChangeReason =
  | 'wheel'
  | 'touch'
  | 'keyboard'
  | 'indicator'
  | 'navigation'
  | 'scroll'
  | 'pages'

interface PageChange {
  previousPageIndex: number
  pageIndex: number
  reason: PageChangeReason
}

interface PageControlProps {
  pageIndex?: number
  defaultPageIndex?: number
  onPageChange?: (change: PageChange) => void
}
```

- Indexes are zero-based. With pages present, the effective index is bounded
  between zero and the last page. With no pages it is zero as a sentinel; no
  navigation request is emitted until a page exists.
- Supplied indexes must be finite non-negative integers; invalid values throw a
  `RangeError`. A valid index beyond the last page is clamped for display. If
  pages are later added, a controlled `pageIndex` is resolved again against
  the new count.
- Omitting `pageIndex` selects uncontrolled mode. `defaultPageIndex` sets the
  initial index, defaulting to zero, and subsequent changes to it are ignored.
  When `pageIndex` is supplied it takes precedence over `defaultPageIndex`.
  Switching between controlled and uncontrolled modes after mount throws an
  error.
- An accepted user navigation produces one `onPageChange` notification with
  the previous effective index, requested index and input reason. Boundary,
  same-index and lock-suppressed requests produce none. In uncontrolled mode
  the notification follows the React state commit. In controlled mode it is a
  request: notify before scrolling and leave the visible index unchanged until
  the owner updates `pageIndex`. The owner may ignore the request. Native
  scrolling can already have moved the viewport before a `scroll` request is
  observed; do not suppress or reverse that native scroll to enforce control.
- Changing `pageIndex` from the owner updates the displayed page without
  emitting `onPageChange`. A change in the page count that changes the
  effective index emits once after commit with reason `pages`; initial mount
  does not emit. Existing page matching remains position-based by default,
  including reorders.
- `scrollLockDuration` continues to govern repeated wheel and touch input,
  not browser animation completion. A notification does not mean that a
  smooth scroll has finished. `scrollDuration` independently controls
  library-managed transitions, and reduced-motion behavior can override it.
  A separate after-animation callback needs a reliable completion contract and
  is not part of this proposal.
- Automatic wheel and touch handling is scoped to the scroller containing the
  gesture target. Browser zoom, horizontal gestures, editable controls, active
  text selections, nested content that can still scroll, and events already
  handled by the consumer remain native. Simultaneous automatic-scrolling
  instances are unsupported because scrolling is window-wide.
- No imperative ref method is introduced in this contract. Consumers needing
  programmatic navigation can update controlled `pageIndex`; an imperative
  API, if needed, requires a separately specified ref and lifecycle contract.

Before implementing this proposal, test controlled and uncontrolled behavior,
prop changes, dynamic children, input sources and SSR/hydration. Coordinate
with the active-page identity work in #31: preserving the active keyed child
across reorders must be opt-in to avoid changing the existing default. In that
mode, a removed active child falls back to the same position if it still
exists, otherwise the last page. Controlled `pageIndex` remains authoritative.
