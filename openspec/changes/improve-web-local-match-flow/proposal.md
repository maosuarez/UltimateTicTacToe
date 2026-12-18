# Proposal

> Priority: **P1**. Source: web app review 2026-12-18. Order: 7 of 13 (web review set). Depends on: `honor-match-time-controls` (clock model). Edits the same files as: `add-web-phone-layout`, `make-web-accessible`, `add-web-game-audio`; do not run them in parallel.

## Why

Local games on web lose progress and have dead ends. Reloading `/play` discards the game without a warning. "Play Now" on Home opens a "No Active Game" page. The "Confirm resignation" setting is stored but never read, so the dialog always appears. Saved local games always have `duration_seconds: 0`. The result modal supports Rematch, but web never passes the action, although the `ui-design-system` spec requires it. The move list shows only the last 12 pairs.

## What Changes

- Save an unfinished local game in the browser and restore it after a reload, with the clocks paused while the page was closed.
- "Play Now" returns to the active match, or starts a local game with the last used settings.
- Respect the "Confirm resignation" setting.
- Record the real duration, and show the same value in the result modal.
- Add Rematch for local games: same names and time control, with sides swapped.
- Show the whole move list, scrolled to the latest move.

## Non-goals

- Online rematch, which needs a new protocol message. The existing `ui-design-system` requirement for it stays open.
- Restoring finished games; those are saved with "Save match".
- Syncing unfinished local games between devices.

## Acceptance Criteria

- Reload in the middle of a local game: board, turn, move list and clocks are restored.
- With the setting off, Resign ends the game at once; with it on, the dialog appears.
- A saved 90 second local game has `duration_seconds` of 90, give or take 1.
- A corrupt or outdated saved game is ignored without an error.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/web`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `web-distribution`: local match restoration, Play Now, resignation setting, duration and rematch.

## Impact

- `apps/web/src/stores/gameStore.ts`, `src/app/play/page.tsx` (534 lines: split into components and a hook, 150 lines maximum each)
- `apps/web/src/app/page.tsx`, `src/components/game/ResultModal.tsx`
