# Tasks

## 1. Types

- [x] 1.1 Define `PythonAgentError` / `PythonAgentErrorKind` in Rust (`executor.rs`) and the discriminated union in `agent.types.ts`; add `test-vectors/ipc/python_agent_error.json` and assert it from both contract suites.

## 2. Wrapper script

- [x] 2.1 Duplicate stdout for the protocol channel and redirect `sys.stdout` to `sys.stderr` (design D1).
- [x] 2.2 Wrap `mount()` and `act()` in `try/except`, answering `{"error", "traceback"}`.
- [x] 2.3 Unit test: parse an `{"error": ...}` line into `agentException`.

## 3. Process management

- [x] 3.1 Pipe stderr and drain it into a bounded buffer thread (design D4).
- [x] 3.2 Distinguish EOF / exited child (`crashed`) from `recv_timeout` expiry (`timeout`).
- [x] 3.3 Add a `Terminated` session state in `PythonAgentRegistry`; return `sessionTerminated` without touching the process.
- [x] 3.4 Change all Python session commands (start, move, end) to return `Result<_, PythonAgentError>`. The file commands (list, import, template, folder) keep `String` errors: no `kind` describes them.

## 4. Tests (gated on `python3` availability)

- [x] 4.1 Fixture agents under `src-tauri/tests/fixtures/agents/`: `raises.py`, `prints.py`, `sleeps.py`, `exits.py`.
- [x] 4.2 One test per acceptance criterion.

## 5. Docs

- [x] 5.1 Update `docs/agent-interface.md`: timeout forfeits the game, `print()` goes to the log, exceptions are reported with traceback.

## 6. Verification

- [x] 6.1 `cargo test`, `cargo check`, `pnpm tsc --noEmit`.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
