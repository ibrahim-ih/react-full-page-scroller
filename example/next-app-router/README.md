# Next.js App Router example

This minimal example keeps `app/page.js` as a Server Component and places the
scroller behind a small `'use client'` boundary in
`app/section-scroller.js`. Server-rendered children can be passed through that
boundary; the scroller's browser event handling starts on the client.

This example uses the local 0.5.0 package. With `dynamicViewport`, server
markup starts with a `100vh` fallback. Supported browsers switch to `100dvh`
after hydration. The example also enables `realignOnResize` to keep the
selected section aligned when its height changes.

From the repository root, with the required Node.js and npm versions:

```bash
npm ci
npm run build
npm ci --prefix example/next-app-router
npm run dev --prefix example/next-app-router
```

The CI integration test builds and starts this app, verifies server-rendered
content in the initial response, checks for browser hydration errors, and
activates navigation between pages. CI currently tests this example with
Next.js 16.5.1 and React 19.3.1; it does not establish support for other
Next.js versions or React 18 inside Next.js.
