# Proposal

> Priority: **P1**. Source: web app review 2026-12-18. Order: 9 of 13 (web review set). Depends on: `add-web-phone-layout` (final layout and drawer). Edits the same files as: `polish-web-details`, `complete-web-spanish-translation`; do not run them in parallel.

## Why

The board cannot be played with a keyboard or a screen reader: its 81 cells are `<div onClick>` with no focus, role or name. The settings tabs, switches, color swatches, the Events/Moves tabs and the "Forgot?" link have the same problem. An automated axe scan found low-contrast text on every page, 6 unlabeled room code fields on Join and 4 unnamed buttons on History. Login labels are not linked to their fields, and almost no page has an `<h1>`.

## What Changes

- Make cells buttons with names such as "Board 5, cell 1, empty", with arrow-key movement and a single tab stop.
- Announce moves, the required sub-board, captures and the result to screen readers.
- Use native or fully described controls for switches, tabs, color swatches and links.
- Link labels to fields, name icon-only buttons and give each page one `<h1>`.
- Raise the contrast of muted text and filled buttons to WCAG AA.
- Keep focus inside dialogs and return it when they close.

## Non-goals

- WCAG AAA.
- Accessibility of the desktop and mobile apps, apart from the shared color tokens they inherit.
- Changing the player colors users can choose.

## Acceptance Criteria

- A full local game can be started, played and finished using only the keyboard.
- An axe scan with WCAG 2 A and AA rules reports no violations on any route, in dark and light themes.
- Cells show a visible focus ring, and each move still re-renders only the affected sub-boards.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/web`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `ui-design-system`: keyboard play, accessible controls and contrast; light token updated.

## Impact

- `apps/web/src/components/game/`, `settings/page.tsx`, `join/page.tsx`, `create/page.tsx`, `history/page.tsx`, `ViewLogin.tsx`
- `packages/ui/src/tokens.css` and `tokens.ts`, shared with desktop; check desktop's copy in `apps/desktop/src/styles/globals.css`
