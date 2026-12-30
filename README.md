# react-full-page-scroller

Build full-screen, section-by-section scrolling experiences with React.

[![npm version](https://img.shields.io/npm/v/react-full-page-scroller)](https://www.npmjs.com/package/react-full-page-scroller)
[![CI](https://github.com/ibrahim-ih/react-full-page-scroller/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/ibrahim-ih/react-full-page-scroller/actions/workflows/ci.yml)

[Live demo](https://ibrahim-ih.github.io/react-full-page-scroller/) · [Documentation](https://ibrahim-ih.github.io/react-full-page-scroller/docs.html) · [API](#api) · [Compatibility](docs/compatibility-matrix.md) · [Next.js App Router example](example/next-app-router/README.md) · [Development](#development) · [Report an issue](https://github.com/ibrahim-ih/react-full-page-scroller/issues)

> Upgrading from 0.4.x? See [New in 0.5.0](#new-in-050).
> Version 0.2.1 remains available on npm and has a smaller API surface.
> The older 0.1.6 release targets React 16 and does not include the TypeScript
> declarations or React 18/19 support described below.

## Features

- Turn each child into a full-viewport page.
- Navigate one page at a time with the mouse wheel or touch gestures.
- Add page navigation and customize its labels and styles.
- Show clickable page indicators with separate active and inactive styles.
- Hide or position built-in controls and synchronize custom controls.
- Scroll nested content normally until it reaches its edge.
- Use the included TypeScript declarations.

## New in 0.5.0

Upgrade with `npm install react-full-page-scroller@^0.5.0`. All six new props
are optional. Existing 0.4.x configurations keep vertical window scrolling
by default. Try the [two-panel demo](https://ibrahim-ih.github.io/react-full-page-scroller/?example=panels)
or [run it locally](example/README.md).

| Goal                                          | API                                                                                         |
| --------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Scroll a sized panel independently            | [`scrollContainer`](#scrolling-inside-a-container)                                          |
| Wrap from the last page to the first          | [`loop`](#loop-navigation)                                                                  |
| Navigate horizontally                         | [`horizontal`](#horizontal-navigation)                                                      |
| Drive a progress bar                          | [`onScrollProgress`](#scroll-progress)                                                      |
| Name pages and manage focus and announcements | [`focusOnPageChange`, `announcePageChanges`, `getPageLabel`](#page-focus-and-announcements) |

## New in 0.4.0

| Goal                                   | API                                                                                |
| -------------------------------------- | ---------------------------------------------------------------------------------- |
| Navigate from a parent                 | [Ref methods](#controlled-and-imperative-navigation) on `FullPageNavigationHandle` |
| Build controls inside a page           | [`useFullPage()`](#navigation-from-child-components)                               |
| Wait for a library animation to finish | [`onTransitionEnd`](#controlled-and-imperative-navigation)                         |
| Filter small wheel movements or swipes | [`wheelThreshold` and `touchThreshold`](#gesture-thresholds)                       |
| Follow mobile browser controls         | [`dynamicViewport`](#dynamic-viewport-height)                                      |

## Installation

Install the 0.5.x release line with

```bash
npm install react-full-page-scroller@^0.5.0
```

Version 0.5.x declares React `^18.3.1 || ^19.0.0` as a peer dependency.

## Quick start

Import `FullPage` and pass a direct child for each section:

```jsx
import FullPage from 'react-full-page-scroller'

const indicatorStyle = {
  width: '10px',
  height: '10px',
  margin: '10px',
  borderRadius: '50%',
  backgroundColor: '#94a3b8',
  cursor: 'pointer'
}

const indicatorStyleActive = {
  width: '20px',
  borderRadius: '5px',
  backgroundColor: '#2563eb'
}

export default function App() {
  return (
    <FullPage
      indicatorStyle={indicatorStyle}
      indicatorStyleActive={indicatorStyleActive}
    >
      <div>
        <h1>Welcome</h1>
      </div>
      <div>
        <h1>About</h1>
      </div>
      <div>
        <h1>Contact</h1>
      </div>
    </FullPage>
  )
}
```

Remove the browser's default body margin in your stylesheet:

```css
body {
  margin: 0;
}
```

The package also provides a named `FullPage` export. Indicators are visible
by default. Pass explicit styles as above to control their appearance.

## Navigation

Pass one `pageNav` item per page. Items are matched to pages by **array
position**, not by `id`. Clicking a button jumps to its corresponding page.

```jsx
const pageNav = [
  { title: 'Welcome', className: 'nav-button' },
  { title: 'About', className: 'nav-button' },
  { title: 'Contact', className: 'nav-button', style: { color: '#2563eb' } }
]

<FullPage
  pageNav={pageNav}
  pageNavContainerClassName='page-nav'
  pageNavContainerStyle={{
    position: 'fixed',
    right: '1rem',
    bottom: '1rem',
    zIndex: 1,
    display: 'flex',
    gap: '0.5rem'
  }}
>
  {/* One page per child */}
</FullPage>
```

The container class and style props position the built-in navigation without
relying on internal selectors. `pageNav` item `className` and `style` continue
to customize each control. Use `pageIndicatorsContainerClassName` and
`pageIndicatorsContainerStyle` for the indicator wrapper, and
`indicatorStyle`/`indicatorStyleActive` for individual indicators.
Without custom indicator styles, dots are 8-by-8 pixels and the active dot is
20 pixels wide.

## API

### `FullPage` props

All props are optional.

| Prop                                | Type                             | Description                                                                                            |
| ----------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `children`                          | `ReactNode`                      | Each direct child becomes a page.                                                                      |
| `pageNav`                           | `PageNavItem[] \| null`          | Navigation items matched to pages by position. Omit or pass an empty array to omit the navigation bar. |
| `sectionIds`                        | `string[]`                       | Unique HTML ID for each page, in the same order as `children`; enables deep links.                     |
| `syncHash`                          | `boolean`                        | Write page changes to browser history; defaults to `false` and requires `sectionIds`.                  |
| `navigationControls` (unreleased)   | `ReactElement`                   | Optional [previous and next buttons](#previous-and-next-buttons). Omitted by default.                  |
| `showPageNav`                       | `boolean`                        | Show the built-in navigation bar; defaults to `true`.                                                  |
| `showPageIndicators`                | `boolean`                        | Show the built-in page indicators; defaults to `true`.                                                 |
| `pageNavContainerClassName`         | `string`                         | Class applied to the built-in navigation container.                                                    |
| `pageNavContainerStyle`             | `CSSProperties`                  | Inline styles for the built-in navigation container.                                                   |
| `pageIndicatorsContainerClassName`  | `string`                         | Class applied to the built-in indicator container.                                                     |
| `pageIndicatorsContainerStyle`      | `CSSProperties`                  | Inline styles for the built-in indicator container.                                                    |
| `indicatorStyle`                    | `CSSProperties`                  | Base inline styles applied to each page indicator.                                                     |
| `indicatorStyleActive`              | `CSSProperties`                  | Inline styles merged over `indicatorStyle` for the active page.                                        |
| `scrollLockDuration`                | `number`                         | Lock duration in milliseconds; defaults to `1000`.                                                     |
| `wheelThreshold` (since 0.4.0)      | `number`                         | Minimum distance per wheel event in CSS pixels. Defaults to `0`.                                       |
| `touchThreshold` (since 0.4.0)      | `number`                         | Minimum swipe distance in CSS pixels. Defaults to `10`.                                                |
| `scrollEasing` (unreleased)         | `(progress: number) => number`   | Customize the curve for a positive `scrollDuration`.                                                   |
| `scrollDuration`                    | `number`                         | Library scroll animation duration in milliseconds; omitted to preserve current behavior.               |
| `automaticScrolling`                | `boolean`                        | Intercept wheel and touch for page navigation; defaults to `true`.                                     |
| `responsiveMode`                    | `ResponsiveMode`                 | Select full-page, normal-flow, or breakpoint-based layout; defaults to `fullpage`.                     |
| `responsiveBreakpoint`              | `number`                         | CSS-pixel width threshold in breakpoint mode; defaults to `768`.                                       |
| `pageIndex`                         | `number`                         | Controlled, zero-based active page index.                                                              |
| `initialPageIndex`                  | `number`                         | Initial zero-based page index in uncontrolled mode; defaults to `0`.                                   |
| `onPageIndexChange`                 | `PageIndexChangeHandler`         | Reports a page change or requests a controlled index update.                                           |
| `onBeforePageChange`                | `(event) => boolean \| void`     | Observe a page change; return `false` to cancel component-initiated navigation.                        |
| `onAfterPageChange`                 | `(event) => void`                | Runs once the page index is committed and any library scroll is initiated.                             |
| `onScrollProgress` (since 0.5.0)    | `(progress: number) => void`     | Report the measured position between the first and last page starts, from 0 to 1.                      |
| `onTransitionEnd` (since 0.4.0)     | `(event) => void`                | Runs when the library finishes scrolling to a new page.                                                |
| `preservePageChildren`              | `boolean`                        | Render original children inside page wrappers; defaults to `false`.                                    |
| `preserveActivePage`                | `boolean`                        | Keep the active keyed child across changes; defaults to `false`.                                       |
| `keyboardNavigation`                | `boolean`                        | Enable focused keyboard navigation; defaults to `false`.                                               |
| `keyboardNavigationLabel`           | `string`                         | Accessible region name; defaults to `Full page navigation`.                                            |
| `focusOnPageChange` (since 0.5.0)   | `boolean`                        | Focus the destination after control or imperative navigation. Defaults to `false`.                     |
| `announcePageChanges` (since 0.5.0) | `boolean`                        | Announce committed changes through a polite status region. Defaults to `false`.                        |
| `getPageLabel` (since 0.5.0)        | `(page, total) => string`        | Localize page names for focus and announcements. Page numbers start at 1.                              |
| `accessibleNavigation`              | `boolean`                        | Render semantic navigation buttons; defaults to `false`.                                               |
| `getPageIndicatorLabel`             | `(pageNumber: number) => string` | Localize indicator names using a one-based page number.                                                |
| `respectReducedMotion`              | `boolean`                        | Respect reduced motion for scrolling and default indicators; defaults to `false`.                      |
| `loop` (unreleased)                 | `boolean`                        | Wrap relative navigation at both ends. Defaults to `false`.                                            |
| `horizontal` (since 0.5.0)          | `boolean`                        | Navigate horizontally. Defaults to `false`.                                                            |
| `scrollContainer` (since 0.5.0)     | `boolean`                        | Scroll within a sized parent. Defaults to `false`.                                                     |
| `dynamicViewport` (since 0.4.0)     | `boolean`                        | Use `100dvh` where supported after mount, with a `100vh` fallback. Defaults to `false`.                |
| `realignOnResize`                   | `boolean`                        | Realign the active page when its measured height changes; defaults to `false`.                         |

`scrollLockDuration` accepts finite values from `0` to `2147483647`
milliseconds. Invalid values throw a `RangeError`. It controls the delay before
another wheel or touch navigation, not the browser's scroll animation. Changes
take effect on the next navigation; `0` releases the lock on the next timer
tick.

`scrollDuration` accepts finite values from `0` to `2147483647` milliseconds.
Invalid values throw a `RangeError`. When omitted, scrolling keeps its existing
browser behavior. A positive value uses a library-managed animation with a
quadratic ease-out curve by default. A value of `0` scrolls immediately. This duration is independent of `scrollLockDuration`.
If `respectReducedMotion` is enabled and the user prefers reduced motion, the
library scrolls immediately and the built-in page-indicator transition is
disabled. Transitions supplied through custom indicator styles are unchanged.
A new navigation interrupts an active transition and continues from the
current viewport position. Changes take effect on the next navigation.

#### Custom scroll easing

**Unreleased.** Pass a pure function to `scrollEasing` to map elapsed time
to the fraction of the distance traveled. This example covers a quarter of
the distance in the first half of a 400 ms transition.

```tsx
<FullPage scrollDuration={400} scrollEasing={(t) => t * t}>
  <section>First</section>
  <section>Second</section>
</FullPage>
```

Use `(t) => t` for constant speed. The default is `(t) => t * (2 - t)`.
The scroller samples the function only between 0 and 1 and fixes the start
and end positions. It clamps finite results to that range. If the function
throws or returns a non-finite value, that frame uses the default curve.

Changes apply to the next navigation. Instant transitions, native scrolling
and transitions skipped by `respectReducedMotion` bypass the function.

#### Gesture thresholds

To filter small movements, use `<FullPage wheelThreshold={8} touchThreshold={24}>`
with your pages. Both values must be finite and non-negative or the component
throws a `RangeError`. A value of `0` accepts any nonzero movement along the navigation axis.

Wheel events are evaluated individually. One line counts as 16 CSS pixels and
one page as the viewport height (width for horizontal pages). Touch distance is measured from the start of
the swipe. Reaching the threshold is enough to navigate. Smaller movements
toward another page are prevented to keep the viewport aligned, without
starting the input lock or calling navigation callbacks.

Automatic wheel and touch handling applies only to gestures that start inside
the scroller. The library leaves browser zoom, cross-axis swipes, editable
controls, active text selections, and events already handled by application
code alone. Nested scrollable content scrolls natively until it reaches an
edge, where the scroller may navigate to another page. By default, gestures beyond the first or last
page are left to the browser unless a page transition is locked.

Use one automatic scroller per document in the default window mode.

#### Loop navigation

**Unreleased.** Enable `loop` to move from the last page to the first
and from the first to the last. For example, press Arrow Up on the first
page to jump to the third.

```tsx
<FullPage loop keyboardNavigation>
  <section>First</section>
  <section>Second</section>
  <section>Third</section>
</FullPage>
```

With two or more pages, wheel gestures, swipes, arrow keys, Page Up/Down
and `next()` or `prev()` all wrap in document order. Home, End and
`goToPage(index)` keep their absolute destinations. Native scrolling
stops at the edges. A wrap scrolls to the existing destination using
your configured duration. No pages are cloned.

The hook flags `isFirstPage` and `isLastPage` still describe the current
position. Keep custom Next and Back buttons enabled at the ends to allow
wrapping.

#### Scroll progress

**Since 0.5.0.** Use `onScrollProgress` for a progress bar
that follows the viewport during native scrolling and animated navigation.
A ref lets the browser update the bar without re-rendering the page tree.

```tsx
import { useRef } from 'react'
import FullPage from 'react-full-page-scroller'

export default function Tour() {
  const bar = useRef<HTMLProgressElement>(null)
  return (
    <>
      <progress
        ref={bar}
        aria-label='Tour progress'
        max={1}
        value={0}
        style={{ position: 'fixed', top: 0, zIndex: 1 }}
      />
      <FullPage
        scrollDuration={400}
        onScrollProgress={(progress) => {
          if (bar.current) bar.current.value = progress
        }}
      >
        <section>Welcome</section>
        <section>Features</section>
        <section>Summary</section>
      </FullPage>
    </>
  )
}
```

The callback runs after mount and when the measured value changes. The first
page starts at 0 and the last starts at 1. With three equal pages the second
starts at 0.5. In flow mode the distances between page starts can differ.
Scrolling past either end clamps the value. Empty, single-page and zero-length
ranges report 0. The calculation uses the active axis and local viewport
when applicable. Use `onPageIndexChange` for discrete page changes.

#### Horizontal navigation

**Since 0.5.0.** Enable `horizontal` for side-by-side pages.
The scroller uses a local viewport with a height of `100vh`. Add
`scrollContainer` to fit a parent with a definite height instead.

```tsx
<FullPage horizontal keyboardNavigation realignOnResize>
  <section>Overview</section>
  <section>Details</section>
</FullPage>
```

Swipe sideways or scroll with a trackpad or vertical mouse wheel. Nested
content scrolls first along the gesture axis. With keyboard navigation
enabled, focus the region and use Left/Right or Page Up/Down. Home and End
jump to the first and last pages in either direction. Page indices,
callbacks and imperative commands keep their usual order.

**Right-to-left navigation (unreleased).** Wrap the example in
`<div dir="rtl">` or set CSS `direction: rtl` on an ancestor. The first page
starts on the right. Press Arrow Left, swipe right or scroll left to
advance. Page Down and scrolling down still advance. Progress runs from
0 on the first page to 1 on the last. The panel reads its direction at
mount. When switching languages, use `key={direction}` on `FullPage` to
remount it and pass `pageIndex` to retain the current page.

Enable `realignOnResize` to realign the active page on width changes.
Responsive `flow` stacks pages vertically and restores the active slide
when returning to full-page mode. Toggling `horizontal` remounts the pages
and resets uncontrolled navigation. As with other local viewports,
`dynamicViewport` has no effect.

#### Scrolling inside a container

**Since 0.5.0.** Give the parent a definite height and enable
`scrollContainer` to scroll a panel independently. Sibling panels can each
have their own controls and keyboard region.

```tsx
<div style={{ height: 360 }}>
  <FullPage
    scrollContainer
    realignOnResize
    keyboardNavigation
    keyboardNavigationLabel='Gallery'
  >
    <section>First image</section>
    <section>Second image</section>
  </FullPage>
</div>
```

Pages fill the panel. Breakpoints use its width and `dynamicViewport` has
no effect. In vertical mode, changing `scrollContainer` remounts the pages and resets
uncontrolled navigation. The URL hash is shared across the document, so
enable `syncHash` on at most one panel.

#### Controlled and imperative navigation

Without `pageIndex`, the scroller manages its active page. Use
`initialPageIndex` to choose the starting page; it is read only on mount.
Alternatively, pass `pageIndex` to make the active page controlled and update
that prop in response to `onPageIndexChange`. The two props are mutually
exclusive, and a scroller must not switch between controlled and uncontrolled
mode after mounting.

Use `goToPage(index)` on a `FullPageHandle` to request a zero-based page.
The four additional methods below require 0.4.0 or later.

| Method             | Result                                                                               |
| ------------------ | ------------------------------------------------------------------------------------ |
| `goToPage(index)`  | Requests an absolute index. Available since 0.3.0.                                   |
| `next()`           | Requests the next page. At the last page, wraps with `loop` or returns `false`.      |
| `prev()`           | Requests the previous page. At the first page, wraps with `loop` or returns `false`. |
| `getCurrentPage()` | Reads the committed zero-based index, or `-1` when empty.                            |
| `getTotalPages()`  | Counts the rendered pages, excluding navigation controls.                            |

Navigation methods return `true` for accepted requests. Invalid, unchanged,
cancelled and recursive requests from a controlled `onPageIndexChange` callback
return `false`. All three methods use the `imperative` trigger. In controlled
mode, repeated calls use the parent's last committed `pageIndex` until the
parent updates it. Since 0.3.1, the parent can ignore requests without
blocking retries. Only the latest request retains its trigger.

Use `FullPageNavigationHandle` for direct access
to all five methods. The original `FullPageHandle` keeps the additions optional
so existing refs and test doubles still compile.

```tsx
import React from 'react'
import FullPage, {
  type FullPageNavigationHandle
} from 'react-full-page-scroller'

function App() {
  const scroller = React.useRef<FullPageNavigationHandle>(null)

  return (
    <>
      <button onClick={() => scroller.current?.prev()}>Previous</button>
      <button onClick={() => scroller.current?.next()}>Next</button>
      <FullPage ref={scroller}>
        <section>First page</section>
        <section>Second page</section>
      </FullPage>
    </>
  )
}
```

The getters read a snapshot. Use `onPageIndexChange` to update rendered
controls. A handle retained after unmount reports zero pages, index `-1`,
and returns `false` for navigation.

`onPageIndexChange` receives the requested or committed index and a
`PageChangeEvent` containing `previousIndex`, `nextIndex`, and `trigger`.
Triggers are `wheel`, `touch`, `keyboard`, `navigation`, `imperative`, `scroll`,
`controlled`, `children`, and `history`. In uncontrolled mode, the callback
runs after the index is committed. In controlled mode, it reports an accepted
request; the scroller waits for the owner to update `pageIndex` before it moves
and calls `onAfterPageChange`. External `pageIndex` changes also invoke the
before/after callbacks with the `controlled` trigger. Initial positioning does
not emit change callbacks.

`onBeforePageChange` runs before component-initiated navigation. Returning
`false` cancels that request: wheel, touch and keyboard defaults remain
available, and controls and imperative navigation do nothing. A parent-provided
`pageIndex` is authoritative, so changes to that prop cannot be cancelled.
Likewise, index changes caused by keyed child updates use the `children` trigger
and cannot be cancelled.
`onAfterPageChange` runs once after the page index is committed and any
library-issued scroll begins. For native scroll changes, it runs after the
active index is tracked. It does not wait for a `scrollDuration` transition or
a smooth browser scroll animation to finish. Invalid `pageIndex` or
`initialPageIndex` values (non-integers or indices outside the available pages)
throw a `RangeError`; passing both throws a `TypeError`. `goToPage` instead
returns `false` for an invalid index.

Use `onTransitionEnd` to run code when the library finishes a page transition.
It receives the same `PageChangeEvent` as `onAfterPageChange`. With a positive
`scrollDuration`, it runs after the final animation frame, independently of
`scrollLockDuration`. If no animation is needed, including when reduced motion
is respected, it runs immediately after `onAfterPageChange`. With the default
duration, the library hands scrolling to the browser and does not wait for
CSS smooth scrolling.

Interrupted animations, initial positioning, layout corrections and native
scroll tracking do not emit `onTransitionEnd`.

#### Navigation from child components

Call `useFullPage()` inside a descendant
of `FullPage` to build controls that follow the current page. The hook reads
the nearest scroller and throws if used outside one. A component that renders
`FullPage` must put the hook in a child component, as in this example.

```tsx
import React from 'react'
import FullPage, { useFullPage } from 'react-full-page-scroller'

function Controls() {
  const {
    pageIndex,
    totalPages,
    isFirstPage,
    isLastPage,
    isTransitioning,
    next,
    prev,
    goToPage
  } = useFullPage()

  return (
    <nav aria-label='Page controls' style={{ position: 'fixed', bottom: 16 }}>
      <button disabled={isFirstPage || isTransitioning} onClick={prev}>
        Previous
      </button>
      <span>
        {pageIndex + 1} / {totalPages}
      </span>
      <button disabled={isLastPage || isTransitioning} onClick={next}>
        Next
      </button>
      <button onClick={() => goToPage(0)}>Start</button>
    </nav>
  )
}

export default function App() {
  return (
    <FullPage showPageIndicators={false} scrollDuration={350}>
      <section>
        <Controls />
        First page
      </section>
      <section>Second page</section>
    </FullPage>
  )
}
```

- `pageIndex` is the committed zero-based index. `totalPages` excludes built-in
  controls. Both boundary flags are true for a single page.
- `next()`, `prev()` and `goToPage(index)` share the ref's boolean return values,
  bounds, vetoes and `imperative` trigger. In controlled mode the index changes
  when the parent updates `pageIndex`.
- `isTransitioning` tracks an active animation started by `scrollDuration`. It
  stays false for instant navigation and native browser scrolling. The wheel
  and touch lock has its own duration.
- The example nests `Controls` inside a section. If a custom component using
  the hook is itself a direct page child, enable `preservePageChildren` so
  React mounts that component.

#### Section deep links and browser history

Pass one unique, non-empty `sectionIds` value for every direct page child. IDs
are rendered on the page wrappers, so ordinary links can target them:

```tsx
<nav aria-label='Sections'>
  <a href='#intro'>Intro</a>
  <a href='#features'>Features</a>
</nav>
<FullPage sectionIds={['intro', 'features']}>
  <section>Introduction</section>
  <section>Features</section>
</FullPage>
```

When this markup is server-rendered or otherwise present in static HTML, these
links work as native fragment links without the scroller's JavaScript. A
matching fragment on mount selects the corresponding page in uncontrolled
mode, overriding `initialPageIndex`; the location is read after hydration, not
during rendering. With controlled `pageIndex`, the prop remains authoritative
and a matching fragment is reported as a `history` request through
`onPageIndexChange`. Matching fragment changes also navigate to their page.
Unknown or malformed fragments are ignored.

`sectionIds` must stay in the same order and have the same length as the page
children when pages are added, removed, or reordered. Duplicate, empty, or
whitespace-containing IDs throw a `TypeError`; a count mismatch throws a
`RangeError`. Update the IDs in the same render as dynamic page changes. If a
fragment becomes unknown after a page is removed, it is ignored. Keep these
IDs unique across the whole document; the scroller validates duplicates in
`sectionIds` but does not inspect unrelated elements.

The scroller never writes to the URL by default. Set `syncHash` to push a
fragment history entry after a committed page change. This preserves the
current path, query, and `history.state`; browser back/forward restores the
matching page, and returning to a URL without a fragment restores the initial
page. Location-originated changes do not write another entry. `syncHash`
requires `sectionIds`; leave it disabled when an application router owns URL
updates.

This is intentionally simpler than [fullPage.js anchors and `data-anchor`](https://github.com/alvarotrigo/fullPage.js#creating-links-to-sections-or-slides),
which also support section/slide fragments and warn about anchor collisions
with page IDs. [Swiper React](https://swiperjs.com/react) exposes optional
`HashNavigation` and `History` modules for slide navigation; this component
uses one native fragment ID per page and does not add nested slide routes.

#### Previous and next buttons

**Unreleased.** Import the optional controls from the separate `/controls`
entry and pass them to `FullPage` through `navigationControls`. Only direct
children count as pages.

```tsx
import React from 'react'
import FullPage from 'react-full-page-scroller'
import { NavigationControls } from 'react-full-page-scroller/controls'

export default function App() {
  return (
    <FullPage
      navigationControls={
        <NavigationControls previousLabel='Back' nextLabel='Continue' />
      }
    >
      <section>Welcome</section>
      <section>Details</section>
    </FullPage>
  )
}
```

The native buttons default to “Previous page” and “Next page”. Use non-empty
labels in the language of your app. Both buttons work with Enter and Space
independently of `keyboardNavigation` and `accessibleNavigation`. With
`loop` disabled, the button facing a boundary is disabled. With fewer than
two pages, both are disabled. The buttons sit at the bottom of the viewport
or panel and can coexist with indicators and page navigation.

#### Custom navigation controls

Set `showPageNav={false}` and/or `showPageIndicators={false}` to replace either
built-in control group. Keep external controls synchronized with the controlled
`pageIndex` and `onPageIndexChange` props, or use `FullPageHandle.goToPage`
with `onPageIndexChange` to observe changes from wheel, touch, keyboard, and
other navigation sources.

```tsx
import React from 'react'

const pages = ['Welcome', 'About', 'Contact']

function App() {
  const [pageIndex, setPageIndex] = React.useState(0)

  return (
    <>
      <nav aria-label='Page navigation'>
        <button
          type='button'
          disabled={pageIndex === 0}
          onClick={() => setPageIndex((index) => index - 1)}
        >
          Previous
        </button>
        {pages.map((title, index) => (
          <button
            type='button'
            key={title}
            aria-current={pageIndex === index ? 'page' : undefined}
            onClick={() => setPageIndex(index)}
          >
            {title}
          </button>
        ))}
        <button
          type='button'
          disabled={pageIndex === pages.length - 1}
          onClick={() => setPageIndex((index) => index + 1)}
        >
          Next
        </button>
      </nav>
      <FullPage
        pageIndex={pageIndex}
        onPageIndexChange={setPageIndex}
        showPageNav={false}
        showPageIndicators={false}
        accessibleNavigation
        keyboardNavigation
      >
        {pages.map((title) => (
          <section key={title}>
            <h1>{title}</h1>
          </section>
        ))}
      </FullPage>
    </>
  )
}
```

The consumer owns the custom controls' accessible names, semantic roles,
keyboard behavior, `aria-current` state, disabled states at the first and last
pages, and focus behavior. The built-in controls retain their existing
accessibility and focus behavior when shown.

#### Native scrolling

Set the `automaticScrolling` option to `false` to leave wheel and
touch gestures and native window scrolling to the browser. The active
indicator follows the nearest page as the window scrolls. Turning the option
off releases an active input lock; turning it on restores the existing
window-level gesture handling.

Navigation buttons and opt-in keyboard navigation remain available and can
still scroll to a page. `realignOnResize`, if enabled separately, can also
realign it. Pages default to `100vh`. Use `responsiveMode` when sections need
normal flow or a responsive breakpoint. Other scroller instances may still
intercept window-level gestures.

```jsx
<FullPage automaticScrolling={false} accessibleNavigation>
  <div>First page</div>
  <div>Second page</div>
</FullPage>
```

#### Responsive normal-flow layout

`responsiveMode="flow"` makes page wrappers use normal document flow at every
viewport width. Each section grows with its content and has a minimum height of
one viewport (`100vh` by default). Wheel, touch, and keyboard scrolling remain
native. Navigation controls can still scroll to a section, and the active
section follows the document.

Use `responsiveMode="breakpoint"` to keep full-page paging above a viewport
width and switch to normal flow at or below `responsiveBreakpoint` (768 CSS
pixels by default). Resizing or rotating across the breakpoint preserves the
active section and aligns it to the top of the new layout. In this mode, the
initial server-rendered markup remains full-page because the server cannot know
the viewport; the client switches after mount, avoiding a hydration mismatch.
Use `"flow"` for a deterministic normal-flow layout on both the server and
client.

```jsx
<FullPage
  responsiveMode='breakpoint'
  responsiveBreakpoint={768}
  accessibleNavigation
>
  <section>First section</section>
  <section>A section that can grow taller than the viewport</section>
</FullPage>
```

`responsiveMode` defaults to `"fullpage"` and does not change existing layout.
The breakpoint must be a finite, non-negative CSS-pixel value.
`automaticScrolling` continues to control gesture interception in full-page
mode; responsive flow always leaves scrolling to the browser.
`realignOnResize` does not snap the document while normal-flow mode is active.

Unlike fullPage.js, which also supports height breakpoints and per-section
responsive auto-height, this option uses one width breakpoint for the whole
scroller. Every section switches to normal flow together; height-based
breakpoints and mixed per-section layouts are not included.
See [fullPage.js responsive options](https://alvarotrigo.com/fullPage/docs/#responsiveWidth)
and [responsive auto-height sections](https://alvarotrigo.com/fullPage/docs/#responsive-auto-height-sections)
for that library's alternatives.

#### Rendering original page children

The `preservePageChildren` option renders each original child,
including custom React components, DOM elements, props, events and refs:

```jsx
<FullPage preservePageChildren>
  <WelcomeSection title='Welcome' />
  <section className='about'>About</section>
</FullPage>
```

By default, each child is inside a `div` sized to `100vw` by `100vh`. The child's
`className` and `style` remain on the child instead of being copied to the
wrapper. Set the child's dimensions explicitly if it must fill the page and
account for margins or overflow in its content. Fragments remain a single
page; empty conditional children are omitted. Omitting the option preserves
the 0.2.1 rendering behavior.

#### Keeping the active page

The `preserveActivePage` option keeps the active direct child when
pages with stable React keys are inserted, removed or reordered. If the active
child is removed, the page at the same position becomes active, or the last
page if that position no longer exists. When the active position changes, the
window is realigned immediately, including during a scroll lock.

Use stable, unique keys rather than array indexes. Unkeyed children follow
their position. With the option omitted, active-page selection remains
position-based, as before. This option does not change `PageNavItem.id`.

#### Keyboard navigation

Enable `keyboardNavigation` and press Tab to focus the region. Use Arrow
Up/Down (Left/Right when horizontal) or Page Up/Down to move one page.

**Home and End (unreleased).** Press Home to jump to the first page or End
to jump to the last. Both keys follow document order, including in RTL.
A jump emits a single change with the `keyboard` trigger. If the requested
page is already active, the browser handles the key.

Focus stays on the region. Inputs, nested scroll areas and other descendants
keep their own keyboard behavior. Tab and modified keys also retain their
normal behavior. Set `keyboardNavigationLabel` to a non-empty
localized name; an empty name throws an error when this mode is enabled.

```jsx
<FullPage keyboardNavigation keyboardNavigationLabel='Page sections'>
  <div>First page</div>
  <div>Second page</div>
</FullPage>
```

In this mode, native window scrolling is not automatically snapped to a page;
the active indicator follows the nearest page. Wheel and touch gestures still
use the existing window-level page navigation. The built-in indicators and
navigation controls retain their historical semantics unless
`accessibleNavigation` is also enabled.

#### Accessible navigation controls

The `accessibleNavigation` option renders indicators and navigation
items as named buttons. They support Tab, Enter and Space, and expose the
active page with `aria-current="page"`. By default, activating a button keeps
focus on the control. This option is independent of
`keyboardNavigation`; enable both to also navigate from the focused region.
Depending on Safari's macOS keyboard-navigation settings, Option+Tab may be
required to focus buttons.

```jsx
<FullPage
  accessibleNavigation
  keyboardNavigation
  getPageIndicatorLabel={(pageNumber) => `Go to section ${pageNumber}`}
  pageNav={[{ title: 'Welcome' }, { title: 'About' }]}
>
  <div>Welcome</div>
  <div>About</div>
</FullPage>
```

Indicator names default to `Go to page 1`, `Go to page 2`, etc. The callback
must return a non-empty name; otherwise rendering throws. Navigation titles
provide button names: empty titles omit a button, and whitespace-only titles
throw in this mode. Buttons can have different browser-default styling from the
historical `div` controls. Supply indicator styles with sufficient contrast
and preserve a visible focus outline and sufficiently large targets in your
CSS. When indicator styles are omitted in this mode, indicators default to
24-by-24-pixel dots with a 40-pixel-wide active dot and a black-and-white
outline.

#### Page focus and announcements

These optional props require 0.5.0 or later.

```jsx
<FullPage
  accessibleNavigation
  keyboardNavigation
  focusOnPageChange
  announcePageChanges
  getPageLabel={(number, total) => `Section ${number} of ${total}`}
>
  <div>Introduction</div>
  <div>Details</div>
</FullPage>
```

With `focusOnPageChange`, each page wrapper becomes a named group with
`tabIndex={-1}`. Built-in controls, ref commands and hook commands focus
the destination at index commit with `preventScroll`. Arrow keys, Page Up/Down, Home and End
keep focus on the scroller so you can navigate repeatedly. Wheel, swipe,
history, native scrolling and direct prop changes do not move focus.

`announcePageChanges` adds a visually hidden `role="status"` after the
controls. It starts empty and announces committed changes, including changes
accepted by a controlled parent. A newly focused page already exposes its name,
so the status stays silent for that change. If your application already has a
live region for navigation, leave this option off.

Both options use `getPageLabel` for the destination name. The default is
`Page 2 of 3` for the second of three pages. Blank labels use the default.
Use `getPageIndicatorLabel` separately to name the buttons.

#### Reduced motion

The `respectReducedMotion` option makes library-driven window
navigation instant and disables the built-in page-indicator transition when
the browser reports `prefers-reduced-motion: reduce`, even if the page uses
`scroll-behavior: smooth`. The preference is checked on each navigation and
indicator updates, so changes take effect without remounting. If `matchMedia`
is unavailable, existing scroll behavior is retained.

```jsx
<FullPage accessibleNavigation keyboardNavigation respectReducedMotion>
  <div>First page</div>
  <div>Second page</div>
</FullPage>
```

Native scrolling, custom indicator transitions, and other application
animations are unchanged. Use the `prefers-reduced-motion` CSS media query to
control application animations. The scroll lock duration is unchanged.

#### Viewport resize

The `realignOnResize` option immediately aligns the active page
when its rendered height changes after a window resize, including while a
scroll lock is active. Navigation and active-page tracking use each rendered
page's position and height rather than assuming it matches
`window.innerHeight`. Width-only changes do not trigger navigation. This also
snaps a partially scrolled page to its start, including in keyboard mode; leave
it disabled if native partial scrolling should be preserved during resizing.

#### Dynamic viewport height

Enable `dynamicViewport` to let page height follow the available space as
mobile browser controls appear or disappear. Pages and the indicator container
start at `100vh` during server rendering and hydration. After mount, browsers
that support `100dvh` use it automatically. Normal-flow sections use the same
value as a minimum height, so longer content can grow.

```jsx
<FullPage dynamicViewport realignOnResize>
  <div>Introduction</div>
  <div>Details</div>
</FullPage>
```

The two options are independent. With both enabled, a `ResizeObserver` also
detects changes to the scroller's size without a window resize. Browsers
without that API still realign on window resize. Normal flow never snaps on
height changes. Test mobile browser controls on your target devices.

### `PageNavItem`

| Property    | Type            | Required | Description                                                                                             |
| ----------- | --------------- | -------- | ------------------------------------------------------------------------------------------------------- |
| `title`     | `string`        | Yes      | Button label. An empty title hides that page's button.                                                  |
| `className` | `string`        | No       | CSS class for the button; defaults to `page-nav-button`.                                                |
| `style`     | `CSSProperties` | No       | Inline styles for the button.                                                                           |
| `id`        | `number`        | No       | Deprecated: accepted for compatibility but not used for navigation; array position determines the page. |

Since 0.2.1, the package exports the `FullPageProps` and `PageNavItem` TypeScript types.
Existing `id` values need no immediate migration. New integrations should omit
them; removal or assigning them meaning requires a separate breaking change.
See the
[0.x API contract](https://github.com/ibrahim-ih/react-full-page-scroller/blob/develop/docs/api-contract.md)
for the naming policy and the controlled navigation behavior.

### Exported TypeScript types

| Type / export              | Status | Shape and purpose                                                                                           |
| -------------------------- | ------ | ----------------------------------------------------------------------------------------------------------- |
| `FullPageProps`            | 0.2.1  | Props accepted by `FullPage`, including React children and public behavior fields.                          |
| `PageNavItem`              | 0.2.1  | Navigation item with `title`, optional `className` and `style`, and deprecated `id`.                        |
| `FullPageHandle`           | 0.3.0  | Imperative handle with `goToPage` and optional 0.4.0 methods.                                               |
| `UseFullPageResult`        | 0.4.0  | Page state, boundary flags, animation status and navigation commands returned by `useFullPage()`.           |
| `FullPageNavigationHandle` | 0.4.0  | Ref type with all five imperative methods required.                                                         |
| `PageChangeEvent`          | 0.3.0  | Change metadata with `previousIndex`, `nextIndex`, and `trigger`.                                           |
| `PageChangeTrigger`        | 0.3.0  | `wheel`, `touch`, `keyboard`, `navigation`, `imperative`, `scroll`, `controlled`, `children`, or `history`. |
| `PageIndexChangeHandler`   | 0.3.0  | `(pageIndex: number, event: PageChangeEvent) => void`.                                                      |
| `ResponsiveMode`           | 0.3.0  | `fullpage`, `flow`, or `breakpoint`.                                                                        |

The default export is `FullPage`. The same component is also available from
the named `FullPage` export. Import types with `import type` or combine names
as shown in the usage examples. The table lists the first version exporting each type.

### Behavior and limitations

- Pages default to `100vw` by `100vh`. For a direct React element
  child, the library uses its `className`, `style`, and `children` to create the
  page container; other element props and the child component itself are not
  preserved. The `preservePageChildren` option changes this as
  described above.
- Since 0.3.0, stable React keys on direct page elements preserve the state
  of remaining nested components when pages are added, removed or reordered.
  Set `preserveActivePage` to keep the active page by key during reordering.
- Scroll handling uses the browser window. Wheel and touch gestures move one
  page at a time; by default, a one-second lock limits repeated transitions. Scrollable
  elements inside a page can scroll until they reach their edge.
- By default, navigation items and indicators are clickable elements without
  keyboard or ARIA button semantics. The `accessibleNavigation`
  option provides semantic controls, and `respectReducedMotion` opts
  library-driven scrolling into reduced motion. Automated checks and a
  manual screen-reader checklist are documented in
  [Accessibility validation](docs/accessibility.md); manual screen-reader
  validation remains outstanding.

## Development

Development requires Node.js **26.15.0** and npm **11.21.3**. These versions
apply to this repository's tooling, not to the published browser package.

```bash
npm ci --ignore-scripts
npm run build
npm ci --prefix example --ignore-scripts
npm start --prefix example
```

The demo installs a local package copy. After changing the library, rebuild it
and reinstall the example dependencies before starting or building the demo.
See the [example README](example/README.md) for details.

```bash
npm test                              # unit tests, lint, formatting, typecheck, build
npm run typecheck --prefix example    # demo typecheck
npm test --prefix example             # demo unit test
npx playwright install chromium firefox webkit  # once
npm run build --prefix example        # production demo build
npm run test:e2e                      # browser tests against the built demo
```

Run the browser tests after library or demo behavior changes. The demo and
focused keyboard suites run in Chromium, Firefox and WebKit; touch-gesture
tests currently run only in Chromium. For an installed Google Chrome, use
`E2E_BROWSER_CHANNEL=chrome npm run test:e2e`. These automated desktop tests
do not replace checks on physical mobile devices. See the
[CI/CD guide](docs/ci-cd.md#end-to-end-tests) for more.

## Contributing

Use `feature/*` branches targeting `develop`; promote releases to `master`.
See the [contributor workflow](.github/skills/contributor-workflow/SKILL.md),
[CI/CD guide](docs/ci-cd.md), and
[upgrade plan](docs/upgrade-plan.md) for project guidance.

## License

MIT. See [LICENSE](LICENSE).
