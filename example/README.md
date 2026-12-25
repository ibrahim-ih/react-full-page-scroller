This example uses Vite and the library package in the parent directory.

From the repository root, run `npm ci --ignore-scripts`, `npm run build`, and
`npm ci --prefix example --ignore-scripts`. Then use `npm start --prefix example`
to start the demo or `npm run build --prefix example` to create its production
build.

After changing the library, rebuild it and reinstall the example dependencies
before rebuilding the demo: `file:..` is installed as a package copy.

## Try the 0.5.0 preview

Choose **Preview 0.5.0** on the home page or open `./?example=panels`.
This route uses the local development package. The installation command
on the home page still targets the published 0.4.x line.

![The vertical panel on page one and the horizontal panel halfway through the example](panels.png)

- Scroll either panel to compare independent vertical and horizontal navigation.
- Tab to a region and press the indicated arrows. The progress bar follows
  the viewport while the counter shows the committed page.
- Use **Next** or **Previous** to move focus to the named destination.
  Keyboard navigation from the region keeps focus there and updates its live status.
- See [PanelExample.tsx](src/PanelExample.tsx) for the implementation and
  `./docs.html#preview` for a standalone JSX example.

## Try the new options in 0.4.0

1. Open **Indicators** and expand **Interaction options**. Choose a wheel
   threshold of 8 px and a touch threshold of 24 px. Keep automatic navigation
   enabled to try the gestures.
2. Enable **Dynamic viewport height** and open **Code**. The snippet now
   requires 0.4.0 or later. Reset both thresholds to their defaults
   (0 and 10 px) and disable dynamic height to restore 0.3.x output.
3. Follow **Try the controlled state example**. Compare the selected page
   and the last completed transition. On page two, the custom controls use
   `useFullPage()` to navigate without passing a ref through the component tree.

The standalone documentation lives in `public/docs.html`. The production
build copies it to `build/docs.html` for GitHub Pages.

## Customize the demo

The demo lets you edit `pageNav` titles and button colors, customize
`indicatorStyle` and `indicatorStyleActive`, and copy an example reflecting
those settings. Its navigation background selector previews the
`pageNavContainerStyle` prop.
Its suggested CSS removes the browser's default body margin and
lets navigation buttons wrap on narrow screens. Its interaction editor also
previews accessible and keyboard navigation, reduced motion, native scrolling,
responsive layout, and indicator visibility via `showPageIndicators`. Customize
indicator container backgrounds and copied styles with the
`pageIndicatorsContainerStyle` prop.

Choose normal flow at all widths or at the default breakpoint of 768 CSS pixels.
Accessible mode hides whitespace-only navigation titles and uses at
least 24px indicators in the demo. Changes are local to the page and are reset
on reload.
The demo also includes an English reference for the public props and
navigation-item fields. Section IDs make the demo pages addressable by URL
fragments; the generated code always includes the `sectionIds` prop,
and the optional browser-history control demonstrates `syncHash`.
The end-to-end checks transpile, server-render, hydrate, and navigate the code
copied from the demo with default and customized settings against the local
development package.

The Code page links to a separate controlled-state example. Its parent
stores `pageIndex`, accepts scroller requests through `onPageIndexChange`, and
also changes the index with external buttons. It displays the latest
`onAfterPageChange` trigger. See
[`src/ControlledExample.tsx`](./src/ControlledExample.tsx) for the complete
implementation.

Its second page is a custom React component passed directly to `FullPage` with
the `preservePageChildren` option. Its button changes local state,
which remains when navigating away and back. The original component is inside a
viewport-sized wrapper; the demo explicitly sizes its child to fill that wrapper.
Without `preservePageChildren`, the library retains its legacy rendering.
The second page uses the development hook `useFullPage()` to show the current
position and request the previous or next page. The toolbar reports the
`imperative` trigger when the parent accepts those requests.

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
