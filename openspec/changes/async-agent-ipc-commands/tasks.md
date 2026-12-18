# Tasks

- [x] 1. Convert `request_move`, `execute_ast_turn`, `start_custom_model_session` to `async` + `spawn_blocking`; map `JoinError` to the command error type. `cargo check`.
- [x] 2. Audit `AgentRegistry::request_move` lock scope; move `next_move` outside the registry-wide lock (per-session `Arc<Mutex<_>>`). Unit test with two sessions.
- [x] 3. Refactor `PythonAgentRegistry` to per-session `Arc<Mutex<AgentProcess>>` plus a kill handle outside the lock; convert Python commands to `async` + `spawn_blocking`.
- [x] 4. Tests (gated on `python3`): two sessions, one sleeping, other answers promptly; end during in-flight request returns < 100 ms.
- [x] 5. Run IPC contract tests (`ipc_tests`) to confirm JS-visible signatures are unchanged.
- [ ] 6. Manual: play against a heavy custom model and confirm the UI stays responsive.
- [x] 7. `cargo test`, `cargo check`, `pnpm tsc --noEmit`.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
