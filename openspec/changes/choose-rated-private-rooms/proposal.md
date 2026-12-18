# Proposal

> Priority: **P1**. Source: two-player online match test 2026-12-18, problem 3. Order: 3 of 3 (ratings set). Depends on: `honor-match-time-controls` (same function and messages), `implement-elo-rating`.

## Why

The Create page on web says that a private room does not affect ratings, but the database rates every online match between two accounts (`_match_is_rated` only checks the mode). Players can lose points in a game the app called unrated. This was found in the code and has not been reproduced with a private room.

> Decision (project owner, 2026-12-18): the person who creates a private room chooses whether it is rated.

## What Changes

- Add a Rated / Casual choice when creating a private room, in web, desktop and mobile. Casual is the default.
- Public online rooms are always rated.
- Show Rated or Casual in the lobby to both players before the match starts, and during and after the match.
- Store the choice with the match on the server, so that a casual match never changes ratings, even after a reload.

## Non-goals

- Casual public rooms.
- Changing the choice after the opponent has joined.
- Leaving casual matches out of history or win and loss statistics: they still count there.

## Acceptance Criteria

- A casual private match leaves both ratings unchanged, and a rated one changes both.
- The player who joins sees Rated or Casual before the match starts.
- The choice survives a reload and a reconnection.
- A match where either player has no account is never rated, and the lobby says so.
- Older apps can still play: without the new field, a match is rated as it is today.
- `pnpm exec tsc --noEmit` and the tests pass in all three apps, and the SQL tests pass.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `multiplayer`: adds the rated or casual choice.
- `cloud-backend`: only rated matches change ratings.

## Impact

- A new migration for `active_matches`, `matches`, `start_online_match`, `_finish_active_match`, `get_active_match` and `_match_is_rated`
- `packages/types`, `network.types`, `network.store`, `useOnlineGame` and `supabase.service` in the three apps
- Create, lobby, match and result screens in the three apps; both languages
