# Tasks

- [x] 1. Types: `cancelled` variant of the tournament outcome (Rust + `packages/types`), fixture in `test-vectors/ipc/`, both contract suites.
- [x] 2. Running-tournament registry in managed state (`HashMap<tournament_id, Arc<AtomicBool>>`), cleaned up when a run ends.
- [x] 3. Check the flag in `worker_loop`, between moves in `play_match`, and inside the custom-model interpreter next to the deadline check. Tests with fake clock/agents.
- [x] 4. `cancel_local_tournament` command; register in `lib.rs`; typed `notRunning` error.
- [x] 5. Store/service: cancel action; skip standings upload on `cancelled`. Store test.
- [x] 6. UI: cancel button with confirm; prompt when leaving the view during a run; i18n.
- [x] 7.1 `cargo test`, `cargo check`, `pnpm tsc --noEmit`.
- [ ] 7.2 Manual cancel during a long tournament.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
