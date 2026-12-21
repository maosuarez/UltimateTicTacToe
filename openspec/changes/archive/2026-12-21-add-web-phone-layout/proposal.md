# Proposal

> Priority: **P1**. Source: web app review 2026-12-18. Order: 8 of 13 (web review set). Depends on: `fix-web-match-dialogs-on-narrow-windows`, `improve-web-local-match-flow` (splits the play page), `recover-from-expired-auth-links` (`AuthGuard`). Edits the same files as: `make-web-accessible`, `polish-web-details`; do not run them in parallel.

## Why

The web app cannot be used on a phone. At 390px wide, the 240px sidebar leaves 150px for content, and board cells are 6px wide. Collapsing the sidebar gives 24px cells but removes the Settings and Sign out buttons. At 1100px or less, the game view hides the left panel, which holds both clocks; at 860px it also hides moves and chat. Most pages overflow sideways. In addition, no link leads to the player's own `/profile`, and History is only linked from Home; two existing requirements contradict each other on where they belong.

## What Changes

- Below 768px, replace the sidebar with a top bar and a drawer that contains every navigation item, Settings and Sign out.
- Keep Settings and Sign out available when the desktop sidebar is collapsed.
- Show both players, clocks and captured boards next to the board at every width; offer moves and chat in a panel below or in a sheet.
- Size the board to the screen, with cells of at least 32px at 360px wide.
- Make all pages single-column where needed, without sideways scrolling, from 360px up.
- Add My Profile and History to the Account section, which resolves the contradiction.

## Non-goals

- Changes to the native mobile app.
- A new visual style, offline support or installing as a PWA.
- Any visible change at 1280px or wider, except the two navigation items.

## Acceptance Criteria

- At 360, 390, 768 and 1024px no page scrolls sideways, and no controls or texts overlap (today "Add Friend" is covered by the Requests card at 768px, and setting labels sit under their controls).
- At 360px a full local game can be played by touch, with both clocks visible.
- At 390px and with a collapsed sidebar, Settings and Sign out are reachable.
- The 1440px layout matches the current one, apart from the navigation items.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/web`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `web-distribution`: phone navigation and layout; sidebar sections updated.
- `ui-design-system`: match view at small widths.

## Impact

- `apps/web/src/components/layout/Sidebar.tsx`, `AuthGuard.tsx`, `src/app/globals.css`
- Every page in `apps/web/src/app` that uses inline `gridTemplateColumns`
- `src/components/game/Board.tsx`, `SubBoard.tsx`
