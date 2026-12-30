# 0.x API contract

## Compatibility and naming

The public API is the default and named `FullPage` exports, `FullPageProps`,
and `PageNavItem`. The [API reference](../README.md#api) describes the
currently implemented props, defaults, types and units. React remains a peer
dependency and the package remains MIT licensed.

Since 0.3.0, the package also exports `FullPageHandle`, `PageChangeEvent`,
`PageChangeTrigger`, `PageIndexChangeHandler`, and `ResponsiveMode`. These
exports support imperative navigation, controlled state, change metadata,
and responsive layout.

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

## Viewport sizing

The optional `horizontal` boolean defaults to false. When enabled,
pages occupy successive viewport widths in the inherited writing direction. The local
viewport uses `100vh` or the parent height with `scrollContainer`.
Offsets, animation, native scrolling and resize alignment use the horizontal
axis. A vertical wheel can advance pages after nested content reaches its
edge. Vertical swipes are left to the browser. The focused region accepts
Left/Right and Page Up/Down with `keyboardNavigation`. Flow always uses
vertical layout. Changing `horizontal` remounts the scroller.

A horizontal viewport reads its computed CSS direction at mount. In RTL,
Arrow Left and a rightward swipe advance. Arrow Right goes back. Nested
scrollable content uses its own direction. Negative native scroll offsets
map to increasing logical page offsets. Progress, callbacks, indices,
Page Down, Page Up and imperative commands retain document order.
Remount the viewport to apply a direction change.

With `scrollContainer` enabled, a positioned wrapper holds the scrollable
viewport and its sibling controls. Give its parent a definite height.
Offsets, gestures, responsive width and resize alignment use that local
viewport. With ResizeObserver, panel size changes trigger measurement.
Switching between window and local scrolling remounts the scroller. The default is window scrolling.
Hash synchronization remains document-wide.

`dynamicViewport` defaults to false. When enabled, page height, normal-flow
minimum height and the default indicator container height use `100vh` until
mount and switch to `100dvh` where supported. Explicit indicator container
styles take precedence. Realignment still requires `realignOnResize`.

## Previous and next buttons

The optional `navigationControls` prop accepts a `NavigationControls` element
from `react-full-page-scroller/controls`. It defaults to no extra markup.
These controls use the committed page index and the `navigation` trigger.
They respect cancellation, controlled updates and looping in document order.
The visible `previousLabel` and `nextLabel` strings supply the accessible
names. Each control is a native button with `type="button"`.

## Keyboard shortcuts

When `keyboardNavigation` is enabled and the region itself has focus,
Home requests index 0 and End requests the last index. Both use document
order on either axis, including RTL. A jump uses the `keyboard` trigger
and follows the same lock, cancellation and controlled update rules as
the arrow keys. A key targeting the active page retains its default action.
Flow mode, modified keys, composition and focused descendants keep native
keyboard handling.

## Page focus and announcements

`focusOnPageChange` and `announcePageChanges` are independent opt-ins.
Only committed `navigation` and `imperative` changes can move focus.
Announcements follow index commits and skip changes that focus a new group.
`getPageLabel` accepts a one-based page number and the total page count.
Without either option, wrapper semantics and focus behavior are unchanged.

## Scroll sensitivity

`wheelThreshold` (default 0) applies per event and `touchThreshold` (default 10)
applies per swipe. Both are inclusive distances in CSS pixels. Thresholds
only affect automatic navigation and preserve native scrolling at page edges.

## Page control

The implemented API uses `pageIndex`, `initialPageIndex`,
`onPageIndexChange`, and `PageChangeEvent` as documented in the
[API reference](../README.md#controlled-and-imperative-navigation). Indexes are
zero-based and must be valid for the rendered pages. `pageIndex` and
`initialPageIndex` are mutually exclusive; the first is controlled and the
second is read only on mount. Initial positioning does not emit a change
callback. Controlled requests wait for the owner to update `pageIndex`.
Since 0.3.1, ignoring a request does not block retries. A new accepted request
replaces the previous request metadata. A parent update to a different target
uses the `controlled` trigger.

The 0.4.0 ref handle adds `next()`, `prev()`, `getCurrentPage()` and
`getTotalPages()`. Relative requests use the same bounds, vetoes and
`imperative` trigger as `goToPage()`. They use the committed index and stop at the ends
by default. Empty or detached handles report index `-1`, count `0` and reject
navigation. The additional methods are optional on `FullPageHandle` for
0.3.x consumers and required on `FullPageNavigationHandle`.

The optional `loop` prop defaults to false. With at least two pages, it
wraps relative requests from the ref, hook, wheel, touch and keyboard
before validation and callbacks. Wrapping retains the original trigger
and emits one request for the destination. Controlled parents still
decide whether to commit. Native scroll tracking, absolute indices,
Home, End, history and the hook boundary flags keep their existing meaning.
Flow mode keeps native input handling. Explicit relative commands can
still wrap in flow mode.

Change events contain `previousIndex`, `nextIndex`, and `trigger`. Triggers are
`wheel`, `touch`, `keyboard`, `navigation`, `imperative`, `scroll`, `controlled`,
`children`, and `history`. Browser-location changes use `history`; applying
them does not write another URL entry. Existing page matching remains
position-based unless `preserveActivePage` is enabled.

The optional `onScrollProgress(progress: number)` callback samples the
mounted viewport on scroll, React updates and resize. Progress is the
distance from the first page start divided by the distance between the
first and last starts, clamped to [0, 1]. Empty, single-page and collapsed
ranges return 0. Consecutive equal values are suppressed. Disabling the
callback clears the previous sample. Server rendering emits nothing.
The callback observes physical scroll offsets even in controlled mode.

The optional `scrollEasing` function is captured at the start of each
positive-duration animation. It maps normalized elapsed time to distance
on either axis. Only interior frames call the function. Finite outputs are
clamped to [0, 1]. A thrown error or non-finite result uses the default
quadratic ease-out for that frame. Elapsed time determines completion even
if the curve reaches 1 early. Interruption starts a new transition from
the measured position. Reduced motion retains priority.

For an accepted page change that aligns the viewport, `onTransitionEnd`
receives the same event once after `onAfterPageChange` and completion of any
library animation. Controlled requests wait for the parent to commit the index.
Cancellation or unmount discards pending completion. Native scroll tracking
and CSS transition events do not trigger this callback.

## Descendant navigation

Version 0.4.0 exports `useFullPage()` and `UseFullPageResult`.
The nearest `FullPage` supplies the committed index, page count, boundary
flags and the same three navigation commands as its ref. Calling the hook
outside a scroller throws. Command identities remain stable across navigation
and page changes. `isTransitioning` covers library animation frames only.
Native scrolling and the input lock do not set it.

## Section deep links

`sectionIds` is an optional ordered list with exactly one unique, non-empty,
whitespace-free ID per direct page child. The IDs are rendered on the page
wrappers. A valid matching fragment resolves on mount after hydration and on
subsequent hash changes. An unknown or malformed fragment is ignored. IDs must
also be unique across the full document; only duplicates in `sectionIds` are
validated. During dynamic page updates, keep the list aligned with the direct
children; if a fragment's page is removed, that fragment becomes unknown.

For uncontrolled state, an initial matching fragment takes precedence over
`initialPageIndex`. For controlled state, `pageIndex` remains authoritative and
the fragment requests an update through `onPageIndexChange` with the `history`
trigger. `syncHash` is opt-in and defaults to `false`; when enabled it pushes
the active section fragment after committed page changes and listens for
back/forward navigation. It preserves the current path, query, and history
state. It requires `sectionIds`; leave it disabled when a router owns URL
updates. Initial positioning and location-originated changes do not create
history entries.

This API uses ordinary single-level HTML fragment IDs. Unlike
[fullPage.js anchors](https://github.com/alvarotrigo/fullPage.js#creating-links-to-sections-or-slides),
it does not define nested slide anchors. Unlike Swiper's optional
[HashNavigation and History modules](https://swiperjs.com/react), it does not
provide a separate module system or path-based slide history.
