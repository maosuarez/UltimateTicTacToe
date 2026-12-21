# Proposal

> Priority: **P2**. Source: technical evaluation 2026-12-18, finding #9. Order: 13 of 14. Depends on: `deterministic-model-budgets`.

## Why

Online tournament results are reported by clients and nobody verifies them. `supabase/migrations/20260921000002_tournament_results.sql` states it: "match results are reported by the client and cannot be independently verified here; the arithmetic checks only reject impossible" totals. `onlineMatchRunner` plays each game on the device of the X entry's owner, so a modified client can report any result and any leaderboard can be faked.

The `online-tournaments` spec forbids the backend from computing moves, so "server replays every game" contradicts the current architecture. Once games are deterministic (seed + node budget), a cheaper check fits the existing design: **cross-verification by the opponent's device**.

## What Changes

- Each reported game includes `seed`, `budgetVersion` and a hash of the move list.
- The device that owns the O entry re-plays the game from the seed and both IRs (it already has them) and submits its own hash. Matching hashes ⇒ `verified`; mismatch ⇒ `disputed`, excluded from standings until the host resolves (re-run by a third device or host).
- The DB stores `verification_status` per game; standings count `verified` games and `unverified` games whose checker was absent, the latter with a badge.
- Being offline never costs a participant a game. If the opponent is absent past the tournament's absence timeout, the host's device checks the game instead. If the host reported that game, another connected participant checks it. If nobody else is available, the reported result counts as `unverified`.
- Leaderboards built from tournaments show the share of verified games.

## Non-goals

- Server-side game simulation (would require changing the architecture rule; can be revisited later with a WASM build of the engine in an Edge Function).
- Anti-cheat for live human-vs-human games.

## Acceptance Criteria

- A tampered client reporting a wrong winner produces a `disputed` game that does not count in standings (integration test with a fake second client).
- Honest games are `verified` without host action.
- With the opponent absent past the timeout, the host's device can verify the game, and the result is the one the agents played.
- No game is won or lost because a participant is offline.
- A game nobody else can check counts as reported, with an "unverified" badge, and can still be verified later.
- Timed-out moves (`timedOut` flag) make a game `unverifiable`, shown as such.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `online-tournaments`: adds peer verification of reported games and substitute verification when the opponent is absent.

## Decision (project owner, 2026-12-18)

- A tournament measures the agents, not their owners' connections. Ideally each participant runs their own games; if they cannot, the host runs the games they have not run yet, and the absent participant does not lose them.
- The existing "Host Takeover of an Absent Participant's Games" requirement already allows this and stays unchanged, including its absence timeout.
- This replaces an earlier idea, from the same day, that an absent player forfeits.
- Assumption: `unverified` games count in the tournament standings but stay out of any global ranking.

## Impact

- `apps/desktop/src/utils/onlineMatchRunner.ts`, `stores/tournamentStore.ts`, online tournament services
- `supabase/migrations/` (new columns, RPC to submit verification hash)
- Realtime bus messages (`packages/types`)
