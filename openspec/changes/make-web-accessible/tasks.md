# Tasks

## 1. Colors

- [ ] 1.1 Change `--text-3` to at least 4.5:1 on every surface where it is used: `#9A9AA3` in dark and `#63636B` in light meet it on all current surfaces. Keep `tokens.ts` in sync; verify with a unit test that calculates the ratios.
- [ ] 1.2 Give filled primary and danger buttons a background with at least 4.5:1 against white (currently 3.68 and 3.76 in dark), including custom player colors; verify with the same test.

## 2. Board

- [ ] 2.1 Turn cells into named buttons with arrow-key movement and one tab stop, and memoize `SubBoard` and cells; verify with keyboard tests and a render-count test.
- [ ] 2.2 Add a live region for moves, required sub-board, captures and result; verify with tests of the announced text.

## 3. Controls

- [ ] 3.1 Create accessible Switch, Tabs and color choice components and use them in Settings, Play and Login; verify with role and keyboard tests.
- [ ] 3.2 Make Create's option cards a radio group; verify with keyboard tests.
- [ ] 3.3 Label the Join code fields, login and reset fields, and icon-only buttons, and add an `<h1>` per page; verify with axe.
- [ ] 3.4 Use one dialog component with focus handling for sign-out, resign, result and blocked-match dialogs; verify focus moves in and returns.

## 4. Integration check

- [ ] 4.1 Add an automated axe check over all routes and both themes to the tests; verify it reports no violations, and check desktop visually for the token change.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
