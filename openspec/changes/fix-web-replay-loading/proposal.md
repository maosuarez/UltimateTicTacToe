# Proposal

> Priority: **P0**. Source: design review of the three apps 2026-12-18. Order: 1 of 20 (design review set). Depends on: none.

## Why

No replay can be watched on web: the page stays blank, with no message and no way back. Home, History and Saved Replays all link to it. The effect in `apps/web/src/hooks/useReplay.ts` returns early while `matchMeta` is null and depends only on `[matchId]`, so it never runs again when the match data arrives. The moves are never requested, and `app/replays/[matchId]/page.tsx` then returns an empty fragment. Reproduced with a real account and a 45-move match.

## What Changes

- Load the moves once the match data is available.
- Replace the blank page with loading, not found, no recorded moves and error states, each with a way back.

## Non-goals

- New replay features.

## Acceptance Criteria

- Opening a saved match from Home, History or Saved Replays shows its board and controls.
- A match without moves, an unknown id and a failed request each show their own message and a Back button.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/web`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `web-distribution`: replay loading states.

## Impact

- `apps/web/src/hooks/useReplay.ts`, `apps/web/src/app/replays/[matchId]/page.tsx`
