# Proposal

> Priority: **P1**. Source: design review of the three apps 2026-12-18. Order: 15 of 20 (design review set). Depends on: none. Edits the same files as: `polish-mobile-details`, `complete-mobile-local-match-result`; do not run them in parallel.

## Why

One tap on mobile can destroy something. New game erases a game in progress, and Clear local match history and Sign out act at once. Remove friend has no confirmation either.

## What Changes

- Ask for confirmation before each of these actions, naming what will be lost.
- Skip the question for New game when the board is empty or the game has ended.

## Non-goals

- Undo after the action.

## Acceptance Criteria

- Cancelling leaves everything unchanged.
- New game on an empty or finished board does not ask.
- `pnpm typecheck` and `pnpm test` pass in `apps/mobile`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `mobile-native`: confirmation of destructive actions.

## Impact

- `LocalPlayScreen`, `SettingsScreen`, `AccountScreen`, `FriendsScreen` and one shared confirmation component
