## Context

Builds on `online-tournament-system`: the online store, the result bus, and migration `20260923000001_online_tournaments.sql`, which is already applied to `tricki-ultimate` with one live tournament. See proposal.md for the motivation.

Current state:
- **Local.** `run_local_tournament` (`src-tauri/src/game/tournament.rs`) schedules `round_robin(n)`, one game per ordered pair, and runs it on worker threads. It emits `tournament-progress` and `tournament-move`, then persists replays to SQLite. `submit_tournament_results` checks `total = n(n−1)` and `w+l+d = 2(n−1)` per model.
- **Online.**
  - `tournament_matches` is unique on `(tournament_id, player_x_id, player_o_id)`, i.e. one game per ordered pair.
  - `report_tournament_match` authorizes X's owner, or the host 30 s after the owner's last report, but never a game where the host is O.
  - The client derives the schedule in `onlineTournamentSchedule.ts`; `useOnlineTournamentStore` runs games and uses the bus for the live view only.

## Goals / Non-Goals

**Goals:** one series model shared by the local and online paths; a host takeover the server can verify; metrics that cost nothing on the backend.

**Non-Goals:** persisting metrics, anti-cheat replay verification, changing the `tournament-move` 16 ms pacing contract.

## Decisions

### 1. Series schedule: games expanded as (pair, gameIndex)
- One pure function per side builds the same list: for each unordered pair (a, b) in entry order (a entered first) and each `gameIndex` in `0..N`, X is `a` when `gameIndex` is even and `b` otherwise.
  - Rust: `series_schedule(n, N) -> Vec<(x, o, game_index)>` replaces `round_robin`.
  - TS: `buildSeriesSchedule(participants, N)`.
- A game is identified by `(xId, oId, gameIndex)`. Its key `x:o:gameIndex` is used by the bus, the live map and the reported set.
- The server does not store the schedule. It validates each report instead: `game_index BETWEEN 0 AND N-1`, and X must match the alternation. For that it needs to know which of the two entries was entered first, which it derives from `registered_at`, `participant_id` (the same order the client uses).
- *Alternative rejected:* a `tournament_schedule` table filled at start. It would be more rows, a second source of truth, and an extra RPC. Deterministic derivation already works for the current version.

### 2. Schema migration (new file `20260924000001_tournament_series.sql`)
- `online_tournaments`:
  - `+ games_per_pairing int NOT NULL DEFAULT 10 CHECK (10..100)`
  - `+ absence_timeout_minutes int NOT NULL DEFAULT 5 CHECK (1..1440)`
- `tournament_matches`:
  - `+ game_index int NOT NULL DEFAULT 0 CHECK (>= 0)`
  - Replace `uq_tournament_pairing` with `UNIQUE (tournament_id, player_x_id, player_o_id, game_index)`.
  - The existing rows (one tournament, game_index 0) stay valid.
- RPCs, replaced with `CREATE OR REPLACE`; functions whose signature changes are dropped first:
  - `create_online_tournament(title, max, public, model_hash, games_per_pairing DEFAULT 10, absence_timeout_minutes DEFAULT 5)`
  - `report_tournament_match(..., p_game_index int)`. It validates the index and the alternation, and completes the tournament at `N·n(n−1)/2` games.
  - The takeover rule becomes: `v_x.user_id = caller` OR (`caller = host` AND `now() >= greatest(started_at, last report by x-owner's user as reporter) + absence_timeout`). The "host is O" exclusion is removed.
  - Owner activity is measured per *user* from `reported_by`, not per X entry, so a host's own takeover reports never count as the absent owner's activity.
- `submit_tournament_results` gains `games_per_pairing` in the payload. Its checks become:
  - `total_matches = N·n(n−1)/2`
  - per model `w+l+d = N(n−1)`
  - `sum(w) = sum(l)`
  - `tournament_results.total_matches` CHECK widened to `≤ 19000` (20 models, N = 100).
  - A payload without `games_per_pairing` is read as the legacy single-game format (N = 2 over ordered pairs is equivalent to today's n(n−1)), so older clients keep working.
- Existing tournament "Torneo Pre Ingeniero Day" gets the defaults (N = 10). Its one recorded game becomes game_index 0.
  - *Risk:* the old game's X assignment (Random as X) must match the alternation for index 0: Random entered first, so it does.

### 3. Host takeover: manual action in the store
- `useOnlineTournamentStore` gains:
  - `takeOver(participantUserId)`: marks that user's games as "adopted" on this node and restarts the runner.
  - `pairingsForNode`, which returns own games plus adopted users' pending games. Games visibly running elsewhere are skipped.
- The automatic reclaim (`HOST_RECHECK_MS` loop, silent-owner logic) is deleted. An idle host runner simply ends.
- Absence detection is shared by the console and the server rule. `lastActivity(user) = max(startedAt, latest createdAt of a game reported_by user)`, and absent means `now − lastActivity ≥ timeout`.
  - The client value is advisory: it shows or hides the button. The server is authoritative.
  - A rejection (`NOT_AUTHORIZED_REPORTER`, usually clock skew) un-adopts that user and shows the error.

### 4. Metrics
- Rust: new command `system_metrics() -> { cpuPercent, memUsedBytes, memTotalBytes, sampledAt }`.
  - Uses the `sysinfo` crate (new dependency) with a `Mutex<System>` in Tauri state, refreshing CPU and memory only.
  - CPU needs two refreshes spaced apart; the 2 s polling provides that.
- Engine metrics are measured in TypeScript around each `execute_ast_turn` call for online games. For local games, Rust adds `elapsedMs: u64` to `TournamentMove`, a new optional field that the existing 16 ms contract ignores.
- New pure module `utils/tournamentMetrics.ts` holds the ring buffers (10 min at 2 s is 300 samples) and the per-agent aggregates.
- A new store, `metricsStore`, holds only the samples, so chart updates never re-render the tournament views.
  - A hook `useTournamentMetrics(scope)` starts and stops polling through `metrics.service.ts`, the IPC wrapper.
- Bus: new event `metrics:sample { tournamentId, participantId, cpuPercent, memUsedBytes, memTotalBytes, avgMoveMs, gamesPerMinute, sampledAt }`.
  - Each node sends at most one every 2 s.
  - It is validated like the other bus events and dropped if its participantId is not on the roster.
  - The Realtime private-channel policy already restricts sending to entrants and the host.
- Charts are small inline-SVG line charts (`components/charts/Sparkline.tsx`), with no chart library. Only a few series of ≤300 points are drawn, so that stays cheap.

### 5. Tournament page and spectator fallback
- `TournamentPage` keeps two tabs.
  - "Local Test Mode" renders `TournamentSetup` when the local status is `idle`/`error`, and `TournamentDashboard` when it is `running`/`finished`. `TournamentDashboard` already has "New tournament".
- The spectator uses `live[followedKey]` when it exists. Otherwise it uses the latest reported match's `moveLog`, rebuilt with `reconstructBoardState` and labelled "Replay".

### 6. Stores, services and IPC contract summary
- **IPC:**
  - `run_local_tournament({ models, gamesPerPairing? })`; missing means 10, below 10 is rejected.
  - `TournamentSummary` gains `gamesPerPairing`.
  - `TournamentMatchSummary` / `TournamentProgressEvent` gain `gameIndex`.
  - New `system_metrics`.
- **Services:**
  - `supabaseService.onlineTournaments.create/reportMatch` gain the new fields.
  - `tournaments.submitResults` sends `games_per_pairing`.
  - `tournamentBus` gains `publishMetrics`.
  - New `metrics.service.ts` (IPC).
- **Stores:**
  - `useOnlineTournamentStore`: `takeOver`, `adopted` set, series-aware runner, game keys include the index.
  - `useTournamentStore` (local): passes `gamesPerPairing`.
  - New `metricsStore`.
- **Persistence:** SQLite replay rows gain nothing, since `match_id` stays unique per game. The Supabase changes are listed in Decision 2. The UI renders standings from sums, so its cost grows with games only in the match list, which stays virtualized by `max-height` scrolling.

## Risks / Trade-offs

- [Series multiply work: 16 agents × N = 10 is 1,200 games, and online at 150 ms per move that can take hours] → Keep online move pacing at 150 ms only while a game is being watched; otherwise use 0 ms plus the 16 ms bus minimum. Show the estimated games per device in the create dialog.
- [Client and server disagree on entry order and therefore on X alternation] → Both order by `(registered_at, participant_id)`. A parity test covers the TS schedule, and the SQL is checked in the PGlite harness.
- [Host and returning owner play the same game] → The first report wins (unique key). The second gets `MATCH_ALREADY_REPORTED` or a duplicate response and re-syncs. The owner skips games visible as running on the bus.
- [Clock skew makes the takeover button appear early] → The server rejects the attempt, and the client un-adopts and shows the rejection.
- [`sysinfo` adds binary size and platform differences] → Refresh CPU and memory only. Use the command only on desktop; the web build shows a notice.
- [Breaking `run_local_tournament` / `submit_tournament_results` contracts] → Optional parameters with defaults, and the legacy upload format is still accepted.

## Migration Plan

1. Merge the code and apply `20260924000001_tournament_series.sql` to `tricki-ultimate` (validated first with the PGlite harness).
2. Existing online tournaments keep working: defaults are N = 10 and a 5-minute timeout, and recorded games become index 0.
3. Rollback: the migration is additive except for the unique-key swap and the RPC signatures. To roll back, re-create the old unique key (only valid while every tournament has at most one game per ordered pair) and re-run the RPC definitions from `20260923000001`.
