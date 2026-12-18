# Proposal

> Priority: **P1**. Source: web app review 2026-12-18. Order: 6 of 13 (web review set). Depends on: `surface-web-room-connection-failures` (same web files). Edits the same files as: `restore-guest-session-on-reload`, `improve-web-local-match-flow`; do not run them in parallel.

## Why

Players choose "5+3", "10+5" or a custom increment, but no client or server code ever adds the seconds: `customIncrement` is only used to build a label. Desktop has the same labels and the same gap. "No Limit" is stored as 9999 seconds, so web shows 166:39. The server also enforces that value as a real clock, and a resumed match falls back to a 5 minute initial time because `rehydrateFromSnapshot` does not receive the original time control.

## What Changes

- Add the increment to the mover's clock after each accepted move, in local and online games.
- Make the server apply the increment in online matches and return it when a match is resumed.
- Represent "no limit" explicitly: show ∞, never count down and never time out, on the client and the server.
- Show the actual custom time (for example "7+4") in the room list instead of "custom".

> Decision (project owner, 2026-12-18): make increments real; do not remove them from the labels.

## Non-goals

- Other clock types (delay, Bronstein, per-move limits).
- Adding new presets to mobile's picker; mobile only has to respect the increment and the unlimited clock.

## Acceptance Criteria

- In a local 5+3 game, a player who moves at 4:50 sees 4:53.
- In an online 5+3 match both clients and the database agree on the clock after each move.
- A no-limit match shows ∞, and after a reload it is still unlimited.
- A 10+5 match that is resumed keeps its increment.
- An older client can still play against the new server, with no increment.
- Type checks and tests pass in web, desktop, mobile and `packages/game-core`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `multiplayer`: server-side increment and unlimited clock.
- `game-engine`: local clock increment and unlimited clock.

## Impact

- `packages/game-core`, `packages/types`
- A new migration for `active_matches`, `rooms`, `start_online_match`, `submit_online_move`, `claim_online_timeout`, `get_active_match`
- `gameStore`, `network.store`, `useOnlineGame`, `useActiveMatchGuard`, `network.types` and `supabase.service` in all three apps
- Create and Join pages in web and desktop
