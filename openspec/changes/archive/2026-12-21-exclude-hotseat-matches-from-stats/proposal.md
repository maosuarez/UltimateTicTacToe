# Proposal

> Priority: **P1**. Source: web app review 2026-12-18. Order: 5 of 13 (web review set). Depends on: none.

## Why

Saving a local hot-seat game adds a win or a loss to the player's public statistics and win streak, although one person plays both sides. Anyone can raise their wins, win rate and streak by playing alone. `handle_match_completed` already keeps `mode = 'local'` matches unrated, but still passes them to `_apply_match_to_player`.

## What Changes

- **BREAKING (data):** matches with `mode = 'local'` no longer change any `user_stats` value.
- Recalculate existing `user_stats` without local matches.
- Local matches stay in History and Replays.

## Non-goals

- Changing how AI matches (`mode = 'ai'`) count.
- Changing rating rules.
- Revoking achievements that were already unlocked.

## Acceptance Criteria

- Inserting a local match leaves every `user_stats` column and the rating unchanged.
- Online and AI matches are aggregated as before.
- After the migration, each player's stats equal a fresh aggregation of their non-local matches.
- The migration runs twice without changing the result.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `cloud-backend`: statistics no longer include local hot-seat matches.

## Impact

- A new migration in `supabase/migrations/`, later than `20261129000002`
- `supabase/tests/`
- Saved local games shown by web, desktop and mobile statistics
