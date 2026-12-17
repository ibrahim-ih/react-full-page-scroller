This example uses Vite and the library package in the parent directory.

From the repository root, run `npm ci --ignore-scripts`, `npm run build`, and
`npm ci --prefix example --ignore-scripts`. Then use `npm start --prefix example`
to start the demo or `npm run build --prefix example` to create its production
build.

After changing the library, rebuild it and reinstall the example dependencies
before rebuilding the demo: `file:..` is installed as a package copy.

The demo lets you edit `pageNav` titles and button colors, customize
`indicatorStyle` and `indicatorStyleActive`, and copy an example reflecting
those settings. Its navigation background selector previews the unreleased
`pageNavContainerStyle` prop, which is not available in npm version 0.2.1.
Its suggested CSS removes the browser's default body margin and
lets navigation buttons wrap on narrow screens. Its interaction editor also
previews accessible and keyboard navigation, reduced motion, native scrolling,
responsive layout, and indicator visibility via `showPageIndicators`. Choose
indicator container backgrounds and copied styles with the unreleased
`pageIndicatorsContainerStyle` prop.

normal flow at all widths or at the default breakpoint of 768 CSS pixels.
These interaction options are unreleased and are not available in npm version
0.2.1. Accessible mode hides whitespace-only navigation titles and uses at
least 24px indicators in the demo. Changes are local to the page and are reset
on reload.
The demo also includes an English reference for the public props and
navigation-item fields. Section IDs make the demo pages addressable by URL
fragments; the generated code always includes the unreleased `sectionIds` prop,
and the optional browser-history control demonstrates `syncHash`.
The end-to-end checks transpile, server-render, hydrate, and navigate the code
copied from the demo with default and customized settings against the local
development package.

The Code page links to a separate controlled-state example. Its parent
stores `pageIndex`, accepts scroller requests through `onPageIndexChange`, and
also changes the index with external buttons. It displays the latest
`onAfterPageChange` trigger. These props are unreleased and unavailable in npm
version 0.2.1; the example uses the development build. See
[`src/ControlledExample.tsx`](./src/ControlledExample.tsx) for the complete
implementation.

Its second page is a custom React component passed directly to `FullPage` with
the unreleased `preservePageChildren` option. Its button changes local state,
which remains when navigating away and back. The original component is inside a
viewport-sized wrapper; the demo explicitly sizes its child to fill that wrapper.
Without `preservePageChildren`, the library retains its legacy rendering.

On the Navigation page, expand **Try nested scrolling** to try wheel, touch, or
keyboard scrolling inside a focusable nested region. At the region's edge,
scrolling can continue in the surrounding page or navigate to another section.
For example:

```jsx
<FullPage>
  <section>
    <div
      role='region'
      aria-label='Scrollable content'
      tabIndex={0}
      style={{ maxHeight: '120px', overflowY: 'auto' }}
    >
      {/* Content taller than 120px */}
    </div>
  </section>
  <section>Next page</section>
</FullPage>
```

Browser support for scrolling focused regions with the arrow keys varies. The
demo also handles those keys explicitly while the region can scroll; see its
`App.tsx` for that handler.
