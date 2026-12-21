# Proposal

> Priority: **P0**. Source: design review of the three apps 2026-12-18. Order: 2 of 20 (design review set). Depends on: none. Edits the same files as: `improve-web-local-match-flow`, `add-web-phone-layout` (play page); run this one before them; do not run them in parallel.

## Why

In a browser window 1100px wide or less, a finished game shows no result, no Save match and no Home button, and Resign opens nothing. Both dialogs are the first child of `.game-grid` in `apps/web/src/app/play/page.tsx`, and `globals.css` hides `.game-grid > :nth-child(1)` at that width. While a dialog is open the other panels also move one place, so the board shrinks at 1024px and disappears at 768 and 390px.

## What Changes

- Render the dialogs outside the grid.
- Hide panels by class name instead of by position, in web and in the identical desktop rules.

## Non-goals

- A phone layout (`add-web-phone-layout`).

## Acceptance Criteria

- At 390, 768, 1024 and 1440px, finishing a game shows the result and Resign shows its confirmation.
- The board keeps its size and place while a dialog is open.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/web`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `web-distribution`: match dialogs at every width.

## Impact

- `apps/web/src/app/play/page.tsx`, `apps/web/src/app/globals.css`
- `apps/desktop/src/styles/globals.css` and the panels in `GamePage.tsx`
