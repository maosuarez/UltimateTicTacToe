# Proposal

> Priority: **P1**. Source: design review of the three apps 2026-12-18. Order: 14 of 20 (design review set). Depends on: `respect-mobile-safe-areas`. Edits the same files as: `complete-mobile-local-match-result`, `polish-mobile-details`; do not run them in parallel.

## Why

Controls on mobile are too small to tap reliably. Board cells are 32px on a 390px phone and 29px at 360px, although the existing specification asks for a full-width board with at most 8px of padding. "← Home" is 16px high, the decline button in Friends is 32x32 and the Login tabs are 30px high. Settings and Achievements have no back button. Small grey text has a contrast of about 3.3 to 4:1.

## What Changes

- Let the board use the full width, with smaller gaps.
- Give every other control a touch area of at least 44 points.
- Add a back button to Settings and Achievements.
- Raise the contrast of small text in the shared mobile colors.

## Non-goals

- Zooming into a sub-board.
- A light theme.

## Acceptance Criteria

- Cells are at least 36 points wide at 390 and at least 33 at 360.
- No other control has a touch area below 44x44.
- Small text has a contrast of at least 4.5:1.
- `pnpm typecheck` and `pnpm test` pass in `apps/mobile`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `mobile-native`: touch area sizes and back buttons.

## Impact

- `Board`, `SubBoard`, `ScreenHeader`, `TabBar`, `LoginScreen`, `FriendsScreen`, `SettingsScreen`, `AchievementsScreen`
- `packages/ui/src/tokens.ts`, which must match the values chosen in `make-web-accessible`
