# Proposal

> Priority: **P1**. Source: design review of the three apps 2026-12-18. Order: 9 of 20 (design review set). Depends on: `fix-desktop-dialog-backgrounds`. Edits the same files as: `polish-desktop-details`, `make-desktop-accessible`, `make-web-accessible`; do not run them in parallel.

## Why

Several states look wrong, mostly in the light theme. Locked boards are dark grey blocks on web and desktop, because `SubBoard.tsx` uses a fixed `rgba(8,8,10,.5)`. On desktop, disabled buttons look active (there is no `.btn:disabled` rule), the selected options in Settings are hard to tell apart, and the System theme is read once, so a change in the operating system is ignored (`App.tsx:505`). Changing Player O's color also recolors Resign and other warning buttons.

## What Changes

- Add a themed color for locked boards and use it on web and desktop.
- Give disabled buttons on desktop the same look as on web.
- Make the selected option in desktop Settings as clear as on web.
- Follow theme changes of the operating system while System is selected.
- Separate the warning color from Player O's color.

## Non-goals

- A new theme or new player colors.

## Acceptance Criteria

- In both themes, marks on locked boards stay readable and the allowed board stands out.
- The disabled Start Match button does not look active.
- With the System theme, changing the operating system's theme changes the app at once.
- Changing Player O's color does not change Resign.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/desktop` and in `apps/web`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `ui-design-system`: locked boards, warning color and control states.

## Impact

- `SubBoard.tsx` and the global styles in web and desktop, `packages/ui`
- `apps/desktop/src/App.tsx`, `pages/SettingsPage.tsx`
