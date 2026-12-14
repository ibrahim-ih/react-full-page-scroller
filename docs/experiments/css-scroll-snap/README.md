# CSS Scroll Snap paging experiment

This prototype is deliberately outside the production package. Open
[`index.html`](./index.html) in a browser and use the controls to compare
mandatory, proximity, and disabled snapping; `scroll-snap-stop`; nested
overscroll chaining; anchors; keyboard scrolling; reduced motion; and viewport
resizing.

## Initial evidence

Environment: the integrated Chromium browser in VS Code on macOS, Chrome
150.0.7871.250, using the local `file:` URL. Viewports tested were 1280x800,
1280x720, and 390x844. These are browser-emulated sizes, not physical-device
tests.

| Scenario | Observation |
| --- | --- |
| Large wheel gesture, mandatory snap, `scroll-snap-stop: always` | A synthetic 1800px wheel delta from the first section landed on the third section, skipping one page. This does not satisfy a strict one-page-per-gesture contract. |
| Tall section | A 300px wheel delta moved within the tall snap area; a subsequent larger delta reached the next section. Content inside a section taller than the viewport remained scrollable. |
| Nested content at its edge | With `overscroll-behavior: auto`, an outward wheel chained to the parent and advanced to the next page. With `contain`, the parent stayed put. This is a behavior choice, not a free replacement for the library's nested-scroll rules. |
| Deep link | Selecting a section link updated the fragment and scrolled to its target. In this `file:` test, back/forward changed the fragment but did not consistently restore the nested scroller's position. This result is inconclusive until repeated over HTTP and in other engines. |
| Keyboard | PageDown performed native scrolling and snapping; it did not provide a library-level controlled page transition or callback. |
| Reduced motion | Emulating `prefers-reduced-motion: reduce` changed the prototype's computed `scroll-behavior` to `auto`. |
| Resize | The scroller followed viewport changes at the tested emulated sizes through `100dvh`. |
| Package impact | No production source, dependency, or build output is changed by this prototype, so its library bundle impact is zero. |

## Preliminary decision

Do not replace the current engine or add a production CSS Scroll Snap mode based
on this evidence. In this Chromium run, even `scroll-snap-stop: always` did not
enforce one page per large wheel gesture. Native snapping also does not by
itself provide controlled `pageIndex`, navigation callbacks, or reliable
application history synchronization. A future hybrid or opt-in mode would need
to layer and test those contracts explicitly.

This is a preliminary decision, not a cross-browser conclusion. Firefox,
WebKit, real iOS Safari, and Android Chrome were not tested. Deep-link history
also needs a repeat over HTTP; the local server could not be started in this
environment. A Playwright test records per-engine observations as a JSON
attachment in the existing Chromium, Firefox, and WebKit CI projects; that
test has not been run locally. Keep issue #98 open until CI evidence and the
remaining device checks are reviewed.
