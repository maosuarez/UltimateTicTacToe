# Proposal

> Priority: **P0**. Source: design review of the three apps 2026-12-18. Order: 6 of 20 (design review set). Depends on: none. Edits the same files as: the other desktop changes in this set that edit `App.tsx`; do not run them in parallel.

## Why

On desktop, View Replay in the result window and the replay button on Home open a page that says "Select a match from the replays list". Both call `navigate('replay')` without choosing a match (`App.tsx:933`, `HomePage.tsx:185`); History and Saved Replays do it correctly. From the result window, the player also loses the finished board.

## What Changes

- Pass the chosen match from Home and from the result window.
- After a game that has just ended, build the replay from the moves in memory, so that it also works for guests and offline.

## Non-goals

- A new replay viewer.

## Acceptance Criteria

- View Replay opens the right match from the result window, Home, History and Saved Replays.
- A guest can replay the game they have just finished.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/desktop`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `desktop-native`: replay actions open the right match.

## Impact

- `apps/desktop/src/App.tsx`, `pages/HomePage.tsx`, `hooks/useReplay.ts` and the replay store
