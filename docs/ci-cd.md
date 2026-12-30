# CI/CD audit and operating guide

## Repository findings

The Git history establishes `feature/*` branches merging into `develop`, then
`release/*` branches merging into `master`. `develop` is the remote default
branch and integration branch; `master` is the production release branch.
Existing release tags use bare versions such as `0.1.6`. There is no `main`
branch.

Before this change:

- No checked-in GitHub Actions workflows or stable required CI check existed.
  The only CI file was `.travis.yml`, targeting end-of-life Node 10 and 12.
- The library used npm, Create React App's Jest runner, ESLint, TypeScript, and
  microbundle. The demo had its own lockfile and linked the library and React
  toolchain from the parent directory; it was not an independent npm workspace.
- `npm ci` runs the root `prepare` build. Running `npm test` afterwards builds
  again. Repeating that approach in parallel jobs would also build during lint
  and test installation.
- There was no Actions change detection, concurrency policy, dependency cache,
  failure summary, coverage retention, or verified package artifact.
- `npm run deploy` installs/builds the demo and publishes to `gh-pages`.
  GitHub Pages currently serves `/` from that branch using legacy branch builds.
- The session could read Pages configuration but could not inspect branch
  protection or Actions policy settings (HTTP 403). Existing enforcement and
  organization action restrictions therefore remain unverified.

## Architecture

The library uses Vite library mode for CommonJS `dist/index.js` and ESM
`dist/index.modern.mjs`, with `tsc` emitting declarations. Conditional package
exports route native Node imports to the `.mjs` entry and `require` to the CJS
entry; the top-level `main`, `module`, and `types` fields remain available for
older tools. The demo uses Vite with React deduplication and installs a packed
local `file:..` library copy;
its `install-links` setting keeps the library's development dependencies out of
the demo tree. The library keeps Vite's widely available browser baseline, and
the demo derives its JavaScript and CSS targets from its existing browserslist.

The reusable `.github/workflows/ci.yml` workflow owns validation and
distributable output:

```text
Detect changes
  +-- Validate automation (when automation changes)
  +-- Validate source: ESLint and library typecheck
  +-- Test library: Jest and coverage
  +-- Build library and verify demo:
      library build -> locked demo install -> demo typecheck -> demo Jest project
      -> demo build -> Playwright e2e on the built demo
      -> Next.js App Router build and hydration/navigation e2e
      -> verify/package library -> upload artifacts
All selected jobs -> CI checks (stable required merge gate)
```

Independent jobs run in parallel. Demo verification stays with the build job
because `file:..` consumes the library build output and its Jest project uses
the root Jest configuration. Splitting each short demo step into a separate job
would require more cold installs and artifact transfers. There is one library
build, not a build in every job or another build during packaging. A small
composite action shares the Node/cache/install setup. The publishing workflow
calls CI on the release commit and consumes its verified package artifact.

CI itself never publishes a package, pushes `gh-pages`, or changes Pages
settings. Publishing a stable GitHub release triggers the separate npm workflow
after full verification; prereleases and manual CI runs do not publish.

## ESM size budget

The package build keeps React and React DOM external. CI extracts the ESM entry
from the exact `npm pack` archive and requires its `gzip -n -9` size to be at
most **6,912 bytes**. This measures the ESM entry alone, excluding React and
the rest of the npm archive. The baseline at commit `b3f0f7e` was 2,324 bytes.
The previous 5,888-byte limit was raised for optional deep links and history
support.

| Build                                                   | ESM bytes | Gzip bytes | Remaining CI budget |
| ------------------------------------------------------- | --------: | ---------: | ------------------: |
| 0.4.0                                                   |    21,052 |      6,648 |                 264 |
| Shared gesture handling, validation and prop forwarding |    19,190 |      6,474 |                 438 |
| Page focus and announcements                            |    20,033 |      6,782 |                 130 |
| Independent scroll containers                           |    19,927 |      6,896 |                  16 |
| Horizontal navigation and scroll state cleanup          |    19,572 |      6,893 |                  19 |
| Scroll progress and shared validation                   |    19,383 |      6,874 |                  38 |
| Page lookup, gestures and rendering                     |    19,001 |      6,811 |                 101 |
| Horizontal RTL navigation                               |    19,125 |      6,892 |                  20 |
| Home and End keyboard shortcuts                         |    19,137 |      6,898 |                  14 |
| Native class fields                                     |    18,861 |      6,821 |                  91 |
| Optional loop navigation                                |    18,997 |      6,868 |                  44 |
| Custom easing and simplified page rendering             |    19,058 |      6,896 |                  16 |
| Indicator rendering and transition state                |    18,858 |      6,858 |                  54 |
| Optional navigation controls (main entry)               |    18,974 |      6,897 |                  15 |

The optional `react-full-page-scroller/controls` entry adds 631 ESM bytes
(396 bytes gzip when compressed separately) for consumers who import it.
The main entry does not import it. Both entries ship ESM, CommonJS and
TypeScript declarations.

The indicator and transition changes saved 200 ESM bytes and 38 gzip
bytes compared with `2d444d7`. Both measurements used the packed ESM entry
on macOS ARM64 with Node 26.15.0 and the same build configuration. CI
measures its own archive on Linux, where gzip sizes can differ.

The shared logic in #179 saved 1,862 bytes before compression and 174 bytes
(2.6%) after compression on macOS ARM64. The table tracks package size only.

Enabling `useDefineForClassFields` lets the existing Vite target keep native
class fields. This saved 77 gzip bytes on macOS ARM64. Loop navigation added
47 gzip bytes. The browser target and CI limit are unchanged.

The page lookup, gesture and rendering changes saved 63 gzip bytes compared with 0.5.0. In full-page
mode, locating the nearest page at 204,875 px among 4,096 pages spaced
100 px apart took 12 offset reads instead of 14. The search reuses the
neighboring offsets when choosing the closest page.

Issue [#97](https://github.com/ibrahim-ih/react-full-page-scroller/issues/97)
proposes a 5,120-byte ceiling. The optimized bundle is 1,777 bytes over
that target. Keep the existing CI guard until a separate review resolves
the gap through further optimization or an explicit budget decision.

To check a local build and archive:

```bash
npm run build
archive="$(npm pack --ignore-scripts)"
bash .github/scripts/check-esm-size.sh "$archive"
tar -xOzf "$archive" package/dist/index.modern.mjs | gzip -n -9 | wc -c
```

The script fails if the archive or ESM entry is missing, the package points to
a different ESM entry, or the compressed size exceeds the budget. A change to
the module entry or budget requires an explicit review.

## Packed package consumers

The package consumer check installs the exact `npm pack` archive into an
isolated temporary project and verifies CommonJS `require`, native Node ESM
imports by package name, TypeScript declarations, and a Vite production build.
The native ESM check uses the package's conditional `import` export directly;
it does not copy or rename the bundle. This tests the real package metadata and
resolution paths with React 18 and 19.

The same check extracts the packed README's quick start and builds it with Vite
against the archive. It also typechecks that README's imperative-navigation
and custom navigation examples against the packed declarations. The custom
navigation excerpt receives its `FullPage` import as surrounding context.

## Performance characterization

`e2e/performance.spec.ts` records navigation timing, first-scroll response for
repeated page-wheel input, a long scrollable page, and touch response in
Chromium. It runs against the production demo in Chromium, Firefox, and WebKit
at a fixed 1280x720 viewport and device scale factor 1, and attaches raw samples
with median and p95 summaries to the Playwright report. These are
characterization measurements, not pass/fail latency targets or claims that one
browser is faster than another. Compare results only across runs with the same
CI image and browser versions. Cross-library comparisons remain a follow-up
task; the lifecycle and layout evidence below is limited to source review, unit
coverage, and one Chromium trace.

Reference results from [GitHub Actions run `49305907903`](https://github.com/ibrahim-ih/react-full-page-scroller/actions/runs/49305907903)
(Linux, Node 26.15.0, 1280x720 viewport, device scale factor 1):

| Browser (version, scale)     | DCL / load / FCP (ms) | Page wheel median / p95 (ms) | Long-page wheel median / p95 (ms) | Touch median / p95 (ms) |
| ---------------------------- | --------------------: | ---------------------------: | --------------------------------: | ----------------------: |
| Chromium (160.0.8195.19, 1x) |          76 / 76 / 56 |                    0.6 / 1.4 |                         17 / 20.3 |             32.8 / 33.1 |
| Firefox (162.0, 1x)          |         70 / 115 / 48 |                       0 / 15 |                           25 / 30 |            Not measured |
| WebKit (27.2, 1x)            |          65 / 66 / 26 |                      16 / 19 |                           16 / 16 |            Not measured |

This single run contains 18 page-wheel samples, three long-page samples per
engine, and three Chromium touch samples. Treat the results as an initial
reference only: the sample counts are small and no latency threshold is
enforced.

## Comparison boundaries

Third-party versions and licenses below were checked against npm metadata and
the projects' official documentation on 2026-12-14. This is a feature and licensing
comparison only; no timing results from the other packages are claimed.

| Library                                                                          | Version and license | Scope relevant to comparison                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [react-full-page-scroller](../package.json)                                      | 0.5.0, MIT          | Vertical and horizontal React scroller with independent panels. React is a peer dependency. The package has no direct production dependencies.                                                                                                                    |
| [fullPage.js](https://www.npmjs.com/package/fullpage.js/v/4.0.41)                | 4.0.41, GPL-3.0     | Framework-independent full-page sections, horizontal slides, anchors, and extensions ([official docs](https://github.com/alvarotrigo/fullPage.js#introduction)); its license is a material difference for downstream use.                                         |
| [react-page-scroller](https://www.npmjs.com/package/react-page-scroller/v/3.0.1) | 3.0.1, MIT          | React page component with wheel, touch, keyboard, page callbacks, and a configurable animation timer ([official README](https://github.com/vikliegostaiev/react-page-scroller#properties)); its published package lists `babel-polyfill` as a runtime dependency. |
| [Swiper](https://www.npmjs.com/package/swiper/v/14.5.0)                          | 14.5.0, MIT         | General-purpose slider with a React wrapper and optional vertical, mousewheel, keyboard, history, and touch features ([React docs](https://swiperjs.com/react)); it is not a full-page scroller API by default.                                                   |

A future like-for-like run should use four content-only, viewport-height
vertical panels; 1280x720 at device scale factor 1; the same browser builds;
wheel, touch, and keyboard transitions; and a 1000ms transition setting where
each API permits it. Exclude horizontal slides, effects, autoplay, and optional
extensions/modules. Exercise nested long content separately because support
and configuration differ. The current CI run measures only this package; the
other packages have not been installed or benchmarked, so cross-library
performance comparison remains open.

## Lifecycle and layout review

`PageScroller` registers seven window listeners on mount and adds `hashchange`
and `popstate` only when their options require them. Unmount removes those
listeners, clears the scroll-lock timeout, and cancels an active animation
frame. The focused lifecycle test checks all nine listeners and the pending
timeout; scroll-duration tests cover animation-frame cancellation.

The scroll handler exits while a scripted animation frame is active. Geometry
reads otherwise occur when measuring page height, resolving a target page, or
updating scroll position. They are not cached because responsive mode and
dynamic children can change page geometry.

The performance suite separately records Chromium `devtools.timeline` trace
events for six page-wheel transitions and three wheel inputs over a nested
300-paragraph page. In [GitHub Actions run `49315966257`](https://github.com/ibrahim-ih/react-full-page-scroller/actions/runs/49315966257)
(Linux, Node 26.15.0, Chromium 160.0.8195.19, 1280x720, DPR 1), the page-wheel
sequence recorded 107 `Layout` events with 9.510 ms cumulative duration and
114 `UpdateLayoutTree`/`RecalculateStyles` events with 8.838 ms cumulative
duration. The nested-page sequence recorded no events with those names. These
are counts and summed trace-event durations from one run, not wall-clock totals
or a heap-retention measurement; a zero event count does not prove that no
geometry reads occur. The trace is Chromium-specific and is not a cross-browser
comparison or a latency threshold.

## End-to-end tests

`e2e/demo.spec.ts` drives the production demo (`example/build`, served by
`e2e/serve-demo.js`) in Chromium, Firefox and WebKit with Playwright. It covers page
layout, nav buttons, mouse-wheel paging in both directions, first/last page
boundaries, the one-second scroll lock, and absence of console errors. The
touch-gesture cases use Chromium's CDP and are skipped in Firefox and WebKit.
The focused `e2e/keyboard-navigation.spec.ts` suite runs against source in
all three engines to exercise keyboard, reduced motion and resize.
The config (`playwright.config.ts`) fixes a 1280x720 viewport, a single
worker, no retries and a local static server. These desktop-engine tests do
not replace checks on real iOS or Android devices. The CI `build` job runs
them after the demo build and uploads
`e2e-report-<run_id>-<run_attempt>` (HTML report, traces, failure screenshots).
See the [tested compatibility matrix](compatibility-matrix.md) for exact
automated coverage and outstanding device and screen-reader checks.

The build job allows 30 minutes for setup, browser tests, Next.js checks and
packaging. Installing Ubuntu dependencies and downloading browsers are separate
steps so the job log shows which download took time. Both Playwright configs
use the full `chromium` channel. CI skips the additional headless shell with
`--no-shell`. Remove that flag if either suite switches to the default
Chromium headless shell.

The separate `example/next-app-router` fixture keeps its route as a Server
Component and places the scroller behind a client boundary. Its production
build and Chromium test verify the initial server response, hydration without
browser errors, and navigation after hydration. See the [Next.js example](../example/next-app-router/README.md)
for the client boundary pattern and supported test versions.

```bash
npm ci
npx playwright install chromium firefox webkit  # once
npm run build
npm ci --prefix example --ignore-scripts  # refresh the packed local library
npm run build --prefix example    # production demo build
npm run test:e2e                  # headless; test:e2e:headed to watch
npm ci --prefix example/next-app-router --ignore-scripts
npm run build --prefix example/next-app-router
npm run test:e2e:next
```

If the Chromium download is unavailable, use an installed Chrome with
`E2E_BROWSER_CHANNEL=chrome npm run test:e2e`; Firefox and WebKit are still
required for the full suite. For Chromium alone, add `-- --project=chromium`.
E2E is not part of `npm test` because it needs browsers; run it for any change
to library or demo behavior.

## Triggers and expected scenarios

| Event or change                                                             | Expected execution                                                                                    |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Any opened/reopened/synchronized PR, including forks and release/hotfix PRs | Detect changes, run relevant jobs, always report `CI checks`; no secrets or deployment                |
| Library source, tests, root dependency or configuration changes             | Source validation, library tests, library build, demo verification, package and demo artifacts        |
| Only `example/**` changes                                                   | Source validation and library/demo build verification; skip unrelated library unit tests              |
| Only Markdown, `docs/**`, or license changes                                | Detection and successful `CI checks` only; no dependency install                                      |
| Anything under `.github/**` changes                                         | All jobs, including workflow lint and change-detector regression tests                                |
| Merge or direct push to `develop` or `master`                               | Check the complete before/after push diff; run relevant jobs against the resulting integration commit |
| Push to a feature, release, or hotfix branch                                | No duplicate push run; its open PR gets checked instead                                               |
| New integration branch with an all-zero previous SHA                        | Full verification rather than an invalid comparison                                                   |
| Published stable GitHub release                                             | Full verification, then npm publication of the verified package if the release checks pass            |
| Published prerelease                                                        | Full verification without npm publication                                                             |
| Manual Actions dispatch                                                     | Full verification of the selected ref, without publishing                                             |
| New commits on an open PR                                                   | Cancel outdated runs for that PR                                                                      |
| Overlapping integration/release runs                                        | Do not cancel them; preserve post-merge and release evidence                                          |

PR comparison uses the merge base of the base/head commits, not the last commit
or a two-dot comparison that includes unrelated base-branch changes. Push
comparison covers all commits in the push. Full history is fetched only by the
small detection job. Renames are classified as deletion plus addition, so moves
across library/demo boundaries cannot hide relevant work. Unexpected paths
conservatively select both library and demo checks; invalid Git revisions fail
explicitly. There is no API pagination limit or third-party path-filter action.

There are deliberately no workflow-level `paths` filters: otherwise a docs-only
PR could leave a required check pending forever. Feature pushes are excluded
while PR and post-merge checks remain distinct and necessary. Tag pushes do not trigger CI. Non-PR concurrency groups include the run ID
so GitHub cannot replace an older pending integration/release run in the group.

Workflows and Dependabot configuration are available from the current default
branch (`develop`). Merging into `develop` runs integration CI; npm publication
and GitHub Pages deployment remain separate actions.

## Installation, caching, and versions

- Local development and CI use Node 26.15.0 and npm 11.21.3. `.nvmrc` and
  `devEngines` pin and check the local versions; CI installs the same npm version
  after selecting the exact Node patch. These are development requirements, not
  consumer support declarations. The package does not currently declare a Node
  engine range for consumers.
- CI installs the pinned npm outside the checkout before restoring the npm
  cache: `setup-node` queries npm for its cache directory, and the bundled npm
  may not satisfy this project's strict `devEngines` requirement.
- `npm ci --ignore-scripts --no-audit --no-fund` respects each checked-in lockfile.
  Skipping lifecycle scripts prevents the root `prepare` build and demo-linked
  package preparation from silently rebuilding. Both clean installs and all
  existing build/test commands were validated with lifecycle scripts disabled.
  If a future dependency requires an install hook, review this policy explicitly.
- Node 22's bundled npm 10 was found in the initial hosted run to execute
  `prepare` during `npm pack --ignore-scripts`, rebuilding and polluting the JSON
  manifest. Node 26's bundled npm 11 honors the flag; verify packaging with the
  bundled npm version when changing toolchains, not just the Node executable.
- Jest uses `jest.environment.js` with the official
  `@jest/environment-jsdom-abstract` package and the current `jsdom` release.
  This avoids the deprecated encoding dependency in Jest's bundled environment.
- Scoped npm overrides select patched `glob` and `minimatch` releases for Jest
  and `test-exclude`. These are outside the versions currently requested by
  those packages: run the full test and coverage checks when updating them,
  and remove the overrides once their upstream dependencies support patched
  versions.
- ESLint 10 uses `eslint-plugin-import-x` and `@eslint-react/eslint-plugin`.
  The React rules are selected individually to retain applicable checks; the
  replacement plugin does not offer exact equivalents for every legacy React
  rule. In particular, lint no longer checks duplicate JSX attributes, React
  being in scope for JSX, or binding handlers in JSX. TypeScript catches the
  first two where applicable in the checked TypeScript projects.
- Cache npm's download cache, not `node_modules`, using both lockfiles as the
  cache key input. Each job still performs a clean deterministic install.
  Release verification does not restore the cache.
- First-party Actions are pinned to full commit SHAs with readable release
  comments. Weekly grouped Dependabot PRs update Actions on `develop`, including
  the composite action. `actionlint` is pinned to `v1.7.11`; review its version
  manually when upgrading workflow syntax. Application dependencies are untouched.
- Jobs have explicit timeouts. Jest runs once, in-band, with coverage; lint,
  typechecking, tests, and build retain separate failure steps.
- Coverage uploads run after test failures when not cancelled. Missing coverage
  is reported as a warning; missing successful build artifacts is an error.
  `CI checks` writes a job-results summary and fails if any selected job fails,
  is cancelled, or unexpectedly skips.

## Security and merge enforcement

CI jobs have only `contents: read`; checkout does not persist Git credentials.
The separate publish job additionally receives `id-token: write` for npm
trusted publishing. There is no `pull_request_target`, deployment token, or
repository secret in CI. Event values are passed through
environment variables instead of interpolated into executable shell code.
Fork PRs use the same unprivileged checks, subject to GitHub's fork approval
policy. Maintainers should review workflow and lockfile changes carefully.

An administrator must configure branch protection/rulesets on `develop` and
`master` to require the **CI checks** job from the **CI** workflow, require PR
review, and prevent direct pushes. Select the check after its first successful
run. The workflow supplies the gate but cannot itself prevent merging without
that setting. Do not require conditional individual jobs: they intentionally
skip when irrelevant. Require an up-to-date branch if that matches release
policy. If merge queue is enabled later, add and test a `merge_group` trigger
before enabling the required check for queued merges.

## Naming conventions

| Surface                 | Convention                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| Branches                | `feature/<kebab-case-topic>` from/to `develop`; `fix/<topic>` for normal fixes into `develop`       |
| Release branches        | Preserve `release/<version>`; promote tested releases to `master` and back-merge to `develop`       |
| Production hotfixes     | `hotfix/<topic>` from `master`, reviewed into `master`, then back-merged to `develop`               |
| Workflow files          | Lowercase kebab-case `.yml`; keep `ci.yml` for the single validation pipeline                       |
| Workflow/job/step names | Short descriptive names; stable job ID `checks` and display name `CI checks`                        |
| Composite actions       | `.github/actions/<kebab-case-purpose>/action.yml`                                                   |
| Environment variables   | Uppercase snake case, e.g. `CI`, `BASE_SHA`, `HEAD_SHA`, `FULL_CHECK`                               |
| Future secrets          | Uppercase purpose-specific names; environment-scoped where possible; never reuse an all-purpose PAT |
| Artifacts               | `<purpose>-<run_id>-<run_attempt>` to distinguish runs and reruns                                   |
| Build outputs           | Preserve `dist/` and `example/build/`; do not commit generated output to source branches            |
| Release tags            | Preserve the existing bare semantic version style; do not silently introduce a `v` prefix           |

Artifacts expire after seven days:
`library-coverage-<run_id>-<run_attempt>`, `library-package-<run_id>-<run_attempt>`,
and `demo-site-<run_id>-<run_attempt>`. The package artifact contains an
installable `.tgz`, verified to include `main`, `module`, and `types` entry points.
Already-compressed package uploads disable redundant compression. The demo
artifact contains the production site's files. These are review/debugging
outputs, not permanent release assets.

## Deployment and release operations

Continue reviewing features into `develop` and promoting a release branch to
`master`. Wait for the integration commit's CI to succeed before publishing.
For the demo, retain the existing authorized maintainer command:

```bash
# On the reviewed production revision, with the existing Git credentials
npm ci
npm run deploy
```

This still uses the existing `predeploy` install/build and `gh-pages` publishing
scripts. CI does not rewrite those scripts or the deployment branch.

Do not add an automatic `GITHUB_TOKEN` push as a shortcut: token-authenticated
pushes do not trigger legacy Pages builds. Automated demo deployment needs an
explicit decision between migrating Pages to an Actions source with a protected
deployment environment, or retaining branch-based deployment with an appropriate
credential.

### npm release

#### Release Go/No-Go checklist

Record the decision for the exact candidate commit; do not infer approval from
a passing CI run. Every item needs an owner and an outcome:

- [ ] The release scope, SemVer version, consumer migration impact and release
      notes are reviewed.
- [ ] `package.json`, `package-lock.json`, license, package exports, declarations,
      README and compatibility documents describe the candidate exactly.
- [ ] Full CI passes on the candidate commit, including library, demo, package
      consumer, Next.js, browser and keyboard/accessibility checks.
- [ ] Known defects and unresolved real-device or screen-reader limitations are
      listed, including which combinations were not tested.
- [ ] The ESM bundle and performance evidence are measured for the candidate.
      A remaining budget miss requires an explicit maintainer trade-off, not a silent
      limit increase.
- [ ] A `release/<version>` branch is reviewed and promoted to `master`; the
      exact tag matches the bare package version and is not an inferred prerelease.
- [ ] npm trusted publishing and provenance are verified for the exact workflow
      and artifact.
- [ ] GitHub release approval, npm publication approval and GitHub Pages
      deployment approval are recorded separately. CI must not substitute for
      maintainer authorization.

An unanswered, failed or unavailable check is `NO-GO`. If the candidate is
approved, repeat the exact evidence after merges or release-fix commits; do not
reuse CI results from an older commit.

The package publishes to the public npm registry through
`.github/workflows/publish-npm.yml` using
[trusted publishing](https://docs.npmjs.com/trusted-publishers/), without an npm
token. Configure the package's GitHub Actions trusted publisher with owner
`ibrahim-ih`, repository `react-full-page-scroller`, workflow filename
`publish-npm.yml`, no environment, and direct `npm publish` allowed. Enable it
when the first publication is ready; npm requires the first successful
publication within two days of creating the connection.

After review and an authorized promotion to `master`, wait for CI to pass.
With explicit release approval, publish a stable GitHub release on the reviewed
commit, using the exact bare `package.json` version as its tag (for example
`0.2.1`). The workflow runs full CI, checks the tag and `master` ancestry, and
publishes the tested `.tgz` with npm provenance. The publish job does not check
out or run release source and has no dependency cache or long-lived registry
credential. If rerunning a failed
workflow, rerun all jobs so the package artifact belongs to the current attempt.
Confirm the workflow, version and provenance on npm after publication.

This workflow does not deploy GitHub Pages. Deploy the reviewed demo separately
when authorized.

## Validation and benefits

Local validation used Node 24 with its bundled npm 11, clean locked root/demo installs with scripts
disabled, ESLint, both TypeScript projects, all 15 library suites (62 tests),
the demo test, library/declaration and production demo builds, package contents,
`actionlint`, shell syntax checks, and change-detection regression scenarios.
Existing React test-utils deprecation and mixed bundle export warnings remain
visible; application/test behavior is intentionally unchanged.

Expected benefits are fewer unnecessary runs and builds, parallel source/test/
build feedback, reproducible installs with reusable downloads, bounded runtime
and artifact storage, and a single stable merge check. Docs-only changes install
nothing; demo-only changes skip library unit tests; feature pushes do not double
the PR run. No numerical speedup is claimed without comparable hosted-run data.

Files changed or created:

- `.travis.yml`: removed the superseded Node 10/12 CI definition.
- `.github/workflows/ci.yml`: path-aware validation and release verification.
- `.github/actions/setup-project/action.yml`: shared locked setup and npm cache.
- `.github/scripts/detect-changes.sh`: local Git-based change classification.
- `.github/scripts/test-detect-changes.sh`: regression fixtures for classification.
- `.github/dependabot.yml`: grouped Actions updates targeting `develop`.
- `README.md`: contributor entry point for branch/CI guidance.
- `docs/ci-cd.md`: audit, architecture, scenarios, conventions, and operations.

Remaining administrator/maintainer decisions: enable the required merge gate,
verify allowed Actions and fork approval policies, disable any externally enabled
Travis integration, choose an automated demo deployment policy, establish a
supported runtime matrix (the old `node >=10` claim is not certified by Node 24
CI), and evaluate application dependency upgrades separately. No production
deployment or registry upload was performed as part of this audit.
