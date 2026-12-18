# Proposal

> Priority: **P2**. Source: technical evaluation 2026-12-18, finding #9. Order: 13 of 14. Depends on: `deterministic-model-budgets`.

## Why

Online tournament results are reported by clients and nobody verifies them. `supabase/migrations/20260921000002_tournament_results.sql` states it: "match results are reported by the client and cannot be independently verified here; the arithmetic checks only reject impossible" totals. `onlineMatchRunner` plays each game on the device of the X entry's owner, so a modified client can report any result and any leaderboard can be faked.

The `online-tournaments` spec forbids the backend from computing moves, so "server replays every game" contradicts the current architecture. Once games are deterministic (seed + node budget), a cheaper check fits the existing design: **cross-verification by the opponent's device**.

## What Changes

- Each reported game includes `seed`, `budgetVersion` and a hash of the move list.
- The device that owns the O entry re-plays the game from the seed and both IRs (it already has them) and submits its own hash. Matching hashes ⇒ `verified`; mismatch ⇒ `disputed`, excluded from standings until the host resolves (re-run by a third device or host).
- The DB stores `verification_status` per game; standings only count `verified` games (or `unverified` after a timeout when the opponent is absent, shown with a badge).
- Leaderboards built from tournaments show the share of verified games.

## Non-goals

- Server-side game simulation (would require changing the architecture rule; can be revisited later with a WASM build of the engine in an Edge Function).
- Anti-cheat for live human-vs-human games.

## Acceptance Criteria

- A tampered client reporting a wrong winner produces a `disputed` game that does not count in standings (integration test with a fake second client).
- Honest games are `verified` without host action.
- Timed-out moves (`timedOut` flag) make a game `unverifiable`, shown as such.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `online-tournaments`: adds peer verification of reported games.

## Open question for the product owner

- Should unverified (opponent absent) games count toward standings? Proposed: count, with a badge; exclude from any global ranking.

## Impact

- `apps/desktop/src/utils/onlineMatchRunner.ts`, `stores/tournamentStore.ts`, online tournament services
- `supabase/migrations/` (new columns, RPC to submit verification hash)
- Realtime bus messages (`packages/types`)
