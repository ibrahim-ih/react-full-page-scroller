# Next.js App Router example

This example uses a client boundary for `FullPage` and passes server-rendered
sections through it. The nested counter is a client component. It requires the
unreleased `preservePageChildren` and `accessibleNavigation` options, so test it
with a build containing those options rather than the published 0.2.1 package.

From the repository root, build and pack the library, then install the archive
in the example before starting it:

```sh
npm run build
npm pack --ignore-scripts
npm ci --prefix examples/next-app --ignore-scripts
npm install --prefix examples/next-app --no-save --package-lock=false --ignore-scripts ./react-full-page-scroller-0.2.1.tgz
NEXT_TELEMETRY_DISABLED=1 npm run build --prefix examples/next-app
NEXT_TELEMETRY_DISABLED=1 npm start --prefix examples/next-app
```

The archive name follows the version in the root `package.json`; use that
version's filename if it differs. Installing the archive replaces the published
package in the example without changing its lockfile.
