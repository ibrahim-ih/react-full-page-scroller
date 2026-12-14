# Tested compatibility matrix

This page records the automated coverage on `develop`; it is evidence, not a
promise that every version or device is supported. CI tests a package archive
built from the commit under test, not an already published npm release.

| Area                       | Automated coverage                                                                                                                                                                                                                      | Not established                                                                                                                            |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| React                      | React 19.3.1 from the lockfile and React 18.3.1 in CI. Unit tests and packed-package consumers cover CommonJS, native ESM, Vite, TypeScript, server rendering and hydration.                                                            | Every patch version in the peer dependency ranges, or compatibility with other React renderers.                                            |
| Browser engines            | Playwright 1.66.0 runs the production demo and focused keyboard/reduced-motion suite in Chromium, Firefox and WebKit on GitHub Actions `ubuntu-latest`. The default viewport is 1280×720; selected responsive cases use 390 CSS pixels. | Minimum supported browser versions, Windows/macOS browser behavior, and parity with every browser release.                                 |
| Touch                      | The production-demo suite exercises touch gestures with Chromium CDP.                                                                                                                                                                   | Physical touch hardware, iOS Safari, Android Chrome, browser chrome changes, and touch behavior in Firefox or WebKit.                      |
| Accessibility              | axe-core 4.14.1 scans the accessible-navigation fixture in all three Playwright engines. Automated keyboard, current-page and reduced-motion cases run in those engines as well.                                                        | Screen-reader announcements, manual VoiceOver/NVDA results, or blanket WCAG conformance.                                                   |
| Server and package loading | The packed archive is checked with Node CommonJS `require`, native ESM imports, a Vite production build, TypeScript declarations, SSR and hydration under React 18 and 19.                                                              | Next.js App Router integration; see the separate [SSR and Next.js work](https://github.com/ibrahim-ih/react-full-page-scroller/issues/92). |
| Operating system           | Repository CI runs on GitHub-hosted `ubuntu-latest`.                                                                                                                                                                                    | A Windows or macOS CI matrix, and any package-level minimum Node version.                                                                  |

The browser names refer to the Playwright-managed builds selected by the locked
Playwright version, not an independently maintained minimum-version policy.
The package's React peer range is broader than the two React versions exercised
by CI, so other versions should not be inferred to have equivalent test
coverage.

Real-device and screen-reader checks remain outstanding. Use the
[accessibility checklist](accessibility.md) to record the device, operating
system, browser, screen reader and observed results before making a claim about
those environments.

The test definitions are in [CI](../.github/workflows/ci.yml),
[Playwright configuration](../playwright.config.ts), the
[package-consumer check](../.github/scripts/test-package-consumers.js), and
the [browser test suites](../e2e/).
