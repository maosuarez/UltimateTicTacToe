## Why

First real runs of online tournaments (change `online-tournament-system`) showed four gaps:
- A single game per ordered pair is too noisy to rank AI agents; organizers want every pairing decided over a series of at least 10 games.
- The host cannot see which participant still has games to play, and an absent participant stalls the tournament forever. The automatic 30 s reclaim is invisible and never covers games in which the host plays.
- There is no visibility into how each device and engine performed.
- The "Tournament Dashboard" tab adds nothing.

## What Changes

- **Series per pairing (local and online):**
  - Every unordered pair of agents plays a configurable series of N games (N ≥ 10, default 10). X alternates between the two agents from game to game.
  - Standings and the champion are the sum of all games.
  - Local: `run_local_tournament` takes `gamesPerPairing`. Online: `online_tournaments.games_per_pairing` is set at creation.
  - **BREAKING**: the local schedule is no longer n·(n−1) single games, and `submit_tournament_results` must accept series totals.
- **Host console in the online tournament panel:**
  - One section per participant: their assigned games (pending / running / done), who executed each one, and the results.
  - The host sets an absence timeout X (minutes) when creating the tournament. Once a participant has been inactive for X, the host sees a manual button, **"Run pending games of <user>"**. It makes the host's device play *all* of that participant's pending games, including games in which the host itself plays.
  - The server authorizes that takeover only after X since the owner's last activity, and records `reported_by` on every game.
  - **BREAKING**: removes the automatic 30 s host reclaim and the "host is never O" rule.
- **"View info" panel per tournament**, with performance charts:
  - CPU and RAM of this device, sampled while games run, through a new native Tauri command.
  - Engine metrics: time per move, games per minute, and game duration per agent.
  - Per-participant metrics: every node publishes periodic samples on the result bus, so the host sees every device.
- **Tournament page:**
  - The "Tournament Dashboard" tab is removed. The live view and results of a local run render inside "Local Test Mode".
  - The spectator board replays the last reported game from its stored `move_log` when no live bus events arrive.

## Capabilities

### New Capabilities
- `tournament-performance-metrics`: collecting, publishing and charting device (CPU/RAM) and engine (move time, throughput, game duration) metrics for local and online tournaments.

### Modified Capabilities
- `local-tournament-engine`: round-robin orchestration becomes series of N games per pairing with alternating first player; result aggregation and upload validate series totals.
- `online-tournaments` (introduced by the not-yet-archived `online-tournament-system`): series per pairing; host console; manual host takeover of an absent participant's games after a host-defined timeout, replacing the automatic 30 s reclaim.
- `cloud-backend`: schema and RPC changes for `games_per_pairing`, `absence_timeout_minutes`, per-game reports (`game_index`), manual takeover authorization, and series-aware `submit_tournament_results`.
- `ui-design-system`: tournament page with two tabs (Online Tournaments, Local Test Mode); host console; "View info" performance panel; spectator replay fallback.

## Non-goals

- Server-side execution of games (the cloud stays a ledger and event bus).
- Anti-cheat verification of reported results; results remain trusted from the authorized evaluator, as today.
- Historical storage of metrics beyond the tournament session: metrics live on the bus and in client memory only.
- Tournament formats other than round-robin series (brackets, Swiss).

## Acceptance Criteria

- Local and online tournaments accept N ≥ 10 games per pairing (default 10). A 3-agent tournament with N = 10 plays exactly 30 games, and each agent plays X in half of its games (±1 when N is odd).
- Standings and the champion match the sum of all recorded games, on the server and on every client.
- The host sees, per participant, pending, running and done games, with the executor of each.
- After X minutes of an owner's inactivity, "Run pending games of <user>" appears for that participant only. Using it lets the host's device report all their pending games, including games involving the host. Before X, the server rejects the host's reports for that owner.
- "View info" shows live CPU/RAM and engine charts for the local device, and per-participant charts for every connected node.
- The Tournament page shows only two tabs. A local run shows its live view and results inside "Local Test Mode".
- `pnpm tsc --noEmit`, `cargo check` and `pnpm test` pass.

## Impact

- **Rust (`apps/desktop/src-tauri`):**
  - `game/tournament.rs`: series schedule and `games_per_pairing`.
  - New `system_metrics` command using the `sysinfo` crate (new dependency).
  - Per-move timing added to tournament events.
- **Supabase (`supabase/migrations/`):**
  - New migration altering `online_tournaments` and `tournament_matches` (game index, unique key per game).
  - Rewrites of `report_tournament_match`, `create_online_tournament` and `submit_tournament_results`.
  - Must be applied to the `tricki-ultimate` project.
- **Shared types (`packages/types`):** tournament, online and metrics types.
- **Desktop client:**
  - `onlineTournamentSchedule.ts` (series schedule, owner assignment, absence detection) and `tournamentStore.ts` (series runner, manual takeover, metrics sampling and publishing).
  - `tournamentBus.service.ts` (new `metrics:sample` event).
  - `TournamentPage.tsx`, the online dashboard, a new host console, a "View info" panel with charts, and the local setup and results inside "Local Test Mode".
- **Ordering:** `online-tournament-system` must be archived (specs synced) before this change is archived, because it modifies requirements that change introduces.
