# Proposal

> Priority: **P0**. Source: design review of the three apps 2026-12-18. Order: 7 of 20 (design review set). Depends on: none. Edits the same files as: `respect-mobile-safe-areas` (`App.tsx`); do not run them in parallel.

## Why

`apps/mobile/App.tsx` keeps the current screen in a `useState`, and nothing in the app handles Android's Back button or gesture. The system default then closes the app from any screen, including during an online match, where the player could lose by abandonment.

This was found by reading the code and has not been reproduced on a device.

## What Changes

- Handle Back on every screen: from a secondary screen to the one that opened it, and from a tab to Play.
- Ask before leaving a game in progress.
- Let the system close the app only from Play.

## Non-goals

- Adding a navigation library.
- iOS swipe gestures.

## Acceptance Criteria

- Back never closes the app except from Play.
- During a game, Back asks first; staying changes nothing.
- Back closes an open dialog before anything else.
- `pnpm typecheck` and `pnpm test` pass in `apps/mobile`, and the behaviour is checked on an Android phone or emulator.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `mobile-native`: Android Back navigation.

## Impact

- `apps/mobile/App.tsx`, `src/types/navigation.types.ts`, the local and online game screens
