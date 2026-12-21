# Proposal

> Priority: **P1**. Source: two-player online match test 2026-12-18, problem 1. Order: 1 of 3 (ratings set). Depends on: none. Edits the same files as: `surface-web-room-connection-failures`, `honor-match-time-controls` (`useOnlineGame`); do not run them in parallel.

## Why

After an online match on web, the sidebar kept showing the old rating (1000) until the page was reloaded, while Home already showed the new one (1015 and 990). `invalidateProfile()` is only called by the manual "Save match" button in `apps/web/src/app/play/page.tsx`. Online matches are archived by the server, so nothing calls it. Home is right only because it loads its data again when it opens.

Desktop does refresh, but `GamePage.tsx` calls `refreshAfterMatch` as soon as the local board shows a winner. The winning move is submitted to the server at that same moment, so the refresh can read the old rating. This was found in the code and has not been reproduced.

## What Changes

- Refresh the profile, recent matches and ranking on web when an authoritative online match ends, for every ending: board win, draw, resignation, timeout and abandonment.
- On web and desktop, for both players, refresh only once the server has stored the match.

## Non-goals

- Changing how ratings are calculated (`implement-elo-rating`).
- Mobile: its profile and ranking screens load their data each time they open.

## Acceptance Criteria

- After an online match, the sidebar rating is right for both players without a reload.
- It works for each way a match can end.
- If the stored match cannot be read, the app retries a limited number of times and shows no error over the result.
- `pnpm exec tsc --noEmit` and the tests pass in web and desktop.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `cloud-backend`: the refresh after a match also covers matches stored by the server.

## Impact

- `apps/web/src/app/play/page.tsx`, `apps/web/src/hooks/useOnlineGame.ts`, `apps/web/src/services/supabase.service.ts`
- `apps/desktop/src/pages/GamePage.tsx`, `apps/desktop/src/hooks/useOnlineGame.ts`
