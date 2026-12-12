This example uses Vite and the library package in the parent directory.

From the repository root, run `npm ci --ignore-scripts`, `npm run build`, and
`npm ci --prefix example --ignore-scripts`. Then use `npm start --prefix example`
to start the demo or `npm run build --prefix example` to create its production
build.

After changing the library, rebuild it and reinstall the example dependencies
before rebuilding the demo: `file:..` is installed as a package copy.

The demo lets you edit `pageNav` titles and button colors, customize
`indicatorStyle` and `indicatorStyleActive`, and copy an example reflecting
those settings. Changes are local to the page and are reset on reload.
The demo also includes an English reference for the public props and
navigation-item fields.
