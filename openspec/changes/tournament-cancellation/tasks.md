# Tasks

- [ ] 1. Types: `cancelled` variant of the tournament outcome (Rust + `packages/types`), fixture in `test-vectors/ipc/`, both contract suites.
- [ ] 2. Running-tournament registry in managed state (`HashMap<tournament_id, Arc<AtomicBool>>`), cleaned up when a run ends.
- [ ] 3. Check the flag in `worker_loop`, between moves in `play_match`, and inside the custom-model interpreter next to the deadline check. Tests with fake clock/agents.
- [ ] 4. `cancel_local_tournament` command; register in `lib.rs`; typed `notRunning` error.
- [ ] 5. Store/service: cancel action; skip standings upload on `cancelled`. Store test.
- [ ] 6. UI: cancel button with confirm; prompt when leaving the view during a run; i18n.
- [ ] 7. `cargo test`, `cargo check`, `pnpm tsc --noEmit`; manual cancel during a long tournament.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
