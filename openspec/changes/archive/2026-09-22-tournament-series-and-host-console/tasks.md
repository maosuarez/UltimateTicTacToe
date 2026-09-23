## 1. Contracts and Database

- [x] 1.1 Extend `packages/types` (tournament.ts, tournamentResults.ts): `gamesPerPairing` on local run args/summary, `gameIndex` on local match summary/progress/move (+ optional `elapsedMs`), `gamesPerPairing`/`absenceTimeoutMinutes` on `OnlineTournament`/`CreateOnlineTournamentInput`, `gameIndex` on online pairings/matches/reports, `SERIES_LIMITS` (min 10, default 10, max 100), bus `metrics:sample` payload and `DeviceMetricsSample`; verify `pnpm tsc --noEmit`.
- [x] 1.2 Write `supabase/migrations/20260924000001_tournament_series.sql` (new columns, per-game unique key, series-aware `create_online_tournament` / `report_tournament_match` / `submit_tournament_results`, manual takeover rule measured from the owner's latest report as reporter, removal of the host-is-O exclusion); verify with the PGlite harness: series completion at N·n(n−1)/2, alternation and index validation, premature/late takeover, takeover of a game where the host is O, legacy upload still accepted.
- [x] 1.3 Apply the migration to Supabase project `tricki-ultimate` and verify columns, constraint and RPC signatures via SQL, and that "Torneo Pre Ingeniero Day" still loads with N = 10.

## 2. Local Engine (Rust)

- [x] 2.1 Replace `round_robin` with `series_schedule(n, games_per_pairing)` and thread `games_per_pairing` (default 10, reject < 10 or > 100) through `run_local_tournament`, summary and events (`game_index`); verify Rust unit tests for 2 and 3 models, alternation, and rejection below 10 with `cargo test`.
- [x] 2.2 Add `elapsed_ms` per move to `TournamentMove`; verify an existing tournament test asserts it is present and `cargo check` passes.
- [x] 2.3 Add `sysinfo` and a `system_metrics` Tauri command (CPU %, memory used/total, timestamp) with shared `Mutex<System>` state, registered in `lib.rs`; verify `cargo check` and a unit test of the snapshot mapping.

## 3. Services

- [x] 3.1 Update `supabaseService.onlineTournaments` (`create`, `reportMatch`, mappers) and `tournaments.submitResults` for series fields; verify updated service unit tests.
- [x] 3.2 Add `metrics.service.ts` (IPC wrapper for `system_metrics`, desktop-only error in web) and extend `tournament.service.ts` for `gamesPerPairing`; verify unit tests with mocked transport.
- [x] 3.3 Add `metrics:sample` to `tournamentBus.service.ts` (publish at most every 2 s, parse/validate, drop unknown participants); verify bus tests.

## 4. Pure Logic

- [x] 4.1 Rewrite `onlineTournamentSchedule.ts` for series: `buildSeriesSchedule`, game keys with index, `participantActivity` / `isAbsent`, `gamesForNode` (own + adopted users, skipping games running elsewhere), per-participant progress summary; verify unit tests incl. parity cases shared with the SQL harness.
- [x] 4.2 Add `utils/tournamentMetrics.ts` (ring buffer of 300 samples, per-agent move-time/game-duration aggregates, games per minute); verify unit tests.
- [x] 4.3 Update local result upload mapping (`tournamentResultsUpload.ts`) for series totals; verify unit tests.

## 5. Stores and Hooks

- [x] 5.1 Online store: series-aware runner, remove automatic host reclaim, add `takeOver(userId)` / adopted set with un-adopt on `NOT_AUTHORIZED_REPORTER`, measure per-move time around `execute_ast_turn`, pace moves only for the watched game; verify store tests (series run, takeover authorized/rejected, returning owner skips running games).
- [x] 5.2 Local store: pass `gamesPerPairing`, keep game index in live matches; verify `tournamentStore.test.ts`.
- [x] 5.3 Add `metricsStore` + `useTournamentMetrics(scope)` (2 s polling while a run is active, publish samples on the bus for online, collect remote samples); verify store/hook tests with fake timers.

## 6. UI

- [x] 6.1 `TournamentPage`: remove the "Tournament Dashboard" tab; "Local Test Mode" shows setup or the local dashboard by run status; verify `TournamentPage.test.tsx`.
- [x] 6.2 Series length input (min 10, total games preview) in `TournamentSetup` and `CreateTournamentModal`, plus absence timeout input in the create dialog; verify component tests.
- [x] 6.3 Host console (`TournamentHostConsole.tsx`): per-participant pending/running/done with executor, last activity, and the host-only "Run pending games of <user>" button shown only while absent; verify component tests for visibility and action.
- [x] 6.4 "View info" panel (`TournamentInfoPanel.tsx` + `components/charts/Sparkline.tsx`): device CPU/RAM per device, engine metrics per agent, desktop-only notice in web; available for local runs and online tournaments; verify component tests.
- [x] 6.5 Spectator replay fallback from the latest reported game's move log, labelled "Replay"; verify `LiveMatchSpectator.test.tsx`.

## 7. Verification

- [x] 7.1 Run `pnpm test` (workspace), `pnpm tsc --noEmit` and `cargo check`/`cargo test`; verify all pass.
- [x] 7.2 End-to-end check in the browser with `test-claude`: create a tournament with N = 10 and a 1-minute timeout, confirm the console, "View info" notice, and that the takeover button appears only after the timeout; delete the test tournament afterwards.
