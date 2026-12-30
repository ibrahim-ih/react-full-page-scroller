# Changelog

## Unreleased

### Added

- Add optional native previous and next buttons via `navigationControls` and the separate `/controls` import.
- Customize animated navigation with `scrollEasing` and a positive `scrollDuration`.
- Enable `loop` to wrap wheel, swipe, keyboard and relative ref or hook navigation at both ends.
- Press Home or End in a focused `keyboardNavigation` region to jump to the first or last page.
- Horizontal panels now follow inherited RTL direction for keyboard, swipe, wheel, native scrolling and progress.

### Changed

- Reuse page offsets during navigation, skip unnecessary overflow style checks and avoid rendering unchanged page wrappers.

## 0.5.0

### Added

- Added `onScrollProgress` for normalized vertical and horizontal scroll position.
- Added `horizontal` for left-to-right navigation in full-height and sized panels.
- Added `scrollContainer` for independent scrolling inside sized panels.
- Added optional page focus, live announcements and localized page names
  through `focusOnPageChange`, `announcePageChanges` and `getPageLabel`.

### Changed

- Kept scroll offsets and input locks outside React state and shared navigation
  validation and reduced motion handling. Some validation messages are shorter.
- Added a two-panel example and a GitHub Pages guide. All new props are
  optional. Existing vertical window scrolling remains the default.

## 0.4.0

### Added

- Added optional `dynamicViewport` sizing for pages and indicators with a `100vh` fallback.
- Added optional `wheelThreshold` and `touchThreshold` settings for automatic navigation.
- Added `onTransitionEnd` to report completed page transitions.
- Added `useFullPage()` and `UseFullPageResult` for descendant navigation,
  page position, boundary flags and animation status.
- Added `next()`, `prev()`, `getCurrentPage()` and `getTotalPages()` to the
  scroller ref. Use `FullPageNavigationHandle` for the complete TypeScript API.

### Changed

- Centralized page selection and controlled navigation in the navigation engine.
- Updated the demo, generated snippets and GitHub Pages documentation for 0.4.0.
  Existing gesture defaults and the default `100vh` layout are unchanged.

## 0.3.1

### Fixed

- Controlled navigation accepts new requests when the parent ignores a request
  without rendering again. The latest request supplies the trigger when accepted.
- Updated the API reference and demo to reflect the published 0.3.0 features.
- Stabilized the nested scrolling test in WebKit and excluded generated
  Next.js files from lint checks.

### Security

- Updated Vite to 8.3.7 in the library and demo development environments
  to address [GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7).
  Runtime dependencies are unchanged.

## 0.3.0

### Added

- Controlled and imperative navigation with page change callbacks.
- Responsive layout with full-page, normal flow and breakpoint modes.
- Optional `scrollDuration` prop for library-managed page transitions, separate
  from the wheel and touch input lock.
- Optional `scrollLockDuration` prop to configure the delay between wheel or
  touch page transitions while retaining the one-second default.
- Opt-in `preservePageChildren` prop to render original page children inside
  viewport-sized wrappers.
- Opt-in focused keyboard navigation with a customizable accessible label and
  native window scrolling outside explicit page-navigation gestures.
- Opt-in semantic navigation buttons with current-page state and localizable
  indicator labels.
- Opt-in reduced-motion support for library-driven window scrolling.
- Opt-in active-page realignment when viewport height changes.
- Opt-in preservation of the active keyed page when children change.
- Optional native window scrolling without automatic wheel or touch navigation.
- Optional stable section IDs and browser hash/history synchronization.
- Configurable page navigation and indicator container classes and styles.
- Demo coverage for generated code, hydration, responsive layouts and
  accessibility across Chromium, Firefox and WebKit.

## 0.2.1

### Added

- Interactive demo and HTML API documentation for navigation and indicator options.
- npm trusted publishing with provenance for authorized GitHub releases.

### Changed

- Support React `^18.3.1 || ^19.0.0`, replacing the React 16 peer dependency in
  the last npm release, 0.1.6. Applications using older React versions must upgrade.
- Refresh the package metadata, documentation, build tooling, and CI checks.

### Fixed

- Prevent transient page overscroll during wheel and touch navigation while
  preserving scrolling inside nested content.

## 0.2.0 - 2026-11-05

### Added

- TypeScript support and published type declarations.
- GitHub Actions validation for library and demo changes, with release artifact verification.
- Broad unit and integration test coverage for library behavior.

### Changed

- Expanded API documentation and added contributor workflow guidance.
- React consumers must satisfy the current `^18.3.1` peer dependency; applications
  using older React versions must upgrade before adopting this release.

### Fixed

- Corrected indicator prop defaults and cleaned up the scroll timer on unmount.
