This example uses Vite and the library package in the parent directory.

From the repository root, run `npm ci --ignore-scripts`, `npm run build`, and
`npm ci --prefix example --ignore-scripts`. Then use `npm start --prefix example`
to start the demo or `npm run build --prefix example` to create its production
build.

After changing the library, rebuild it and reinstall the example dependencies
before rebuilding the demo: `file:..` is installed as a package copy.

The demo lets you edit `pageNav` titles and button colors, customize
`indicatorStyle` and `indicatorStyleActive`, and copy an example reflecting
those settings. Its interaction editor also previews accessible and keyboard
navigation, reduced motion, native scrolling, and responsive layout. Choose
normal flow at all widths or at the default breakpoint of 768 CSS pixels.
These interaction options are unreleased and are not available in npm version
0.2.1. Accessible mode hides whitespace-only navigation titles and uses at
least 24px indicators in the demo. Changes are local to the page and are reset
on reload.
The demo also includes an English reference for the public props and
navigation-item fields. Section IDs make the demo pages addressable by URL
fragments; the generated code always includes the unreleased `sectionIds` prop,
and the optional browser-history control demonstrates `syncHash`.
