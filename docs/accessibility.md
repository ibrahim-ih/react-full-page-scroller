# Accessibility validation

The Playwright suite runs axe-core against the keyboard-navigation fixture with
`accessibleNavigation` enabled. The check runs in Chromium, Firefox, and
WebKit as part of `npm run test:e2e`; build the demo first with
`npm run e2e:build`. This automated scan checks the rendered fixture, but does
not verify every interaction or establish blanket WCAG conformance.

The same suite verifies keyboard activation of navigation and indicator
buttons with Enter and Space. Activated controls retain focus, expose
`aria-current="page"`, and synchronize the active page in Chromium, Firefox,
and WebKit. These checks complement, not replace, manual screen-reader testing.

With the opt-in page focus and announcement settings, the browser suite
checks the destination group name, focus, scroll alignment, a silent status
after focus moves and status updates during repeated keyboard navigation.
The tests inspect DOM changes. Speech output still needs manual verification.

## Panel preview

Open `?example=panels` in the development demo. Tab to **Vertical pages**
and press Down. Focus should stay on that region and its status should
read “Vertical page 2 of 3”. Activate **Next** in the horizontal panel.
Focus should move to “Horizontal page 2 of 3” without a duplicate live
announcement. Check that the progress bars have distinct names.

The browser suite checks the panel preview with axe-core and exercises
focus, live status and progress at mobile and desktop widths.

## Manual screen-reader checklist

Run this checklist with the development demo configured with
`accessibleNavigation`, `keyboardNavigation`, and `respectReducedMotion`.
Record the operating system, browser, and screen-reader versions with the
results. Suggested combinations are VoiceOver with Safari on macOS and NVDA
with Firefox or Chrome on Windows.

- Confirm the named “Sections” region and each navigation control are
  announced with an understandable role and accessible name.
- Confirm the active page control is announced as current, and that the
  announced current page updates after button activation and scrolling.
- Use Tab and Shift+Tab to reach the controls; activate them with Enter and
  Space. Confirm focus remains on the activated control and is not moved
  unexpectedly when the page changes.
- In the keyboard fixture, use `?accessible&focus&announce`. Activate a
  navigation button and check that the destination group is announced once.
  Focus the Sections region and use Arrow Down and Page Up. Confirm the region
  retains focus and the screen reader announces each new position once.
- Enable the operating system's reduced-motion preference and confirm
  library-driven navigation is immediate and default indicator changes do not
  animate. Disable the preference and confirm the configured normal scrolling
  and indicator behavior returns.
- Record any missing, duplicated, stale, or confusing announcements and
  retest after fixes.

Do not treat a passing axe scan or this checklist as blanket WCAG
certification.
