# Proposal

> Priority: **P0 — security**. Source: technical evaluation 2026-12-18, finding #2 (filesystem part). Order: 6 of 14.

## Why

Three Python agent commands trust paths supplied by the webview:

- `start_python_agent_session(agent_path)` runs `python3 <wrapper> <agent_path>` for **any** path, so whatever can call `invoke` can execute arbitrary Python files anywhere on disk.
- `import_python_agent(source_path)` copies any `.py` file the webview names into `~/.tricki/agents/` (overwriting an existing agent with the same name).
- `save_agent_template(dest_path)` writes to **any** path (`fs::write(dest, ...)`), which allows overwriting arbitrary user files with the template.

Combined with a script injection in the webview (see `harden-desktop-csp`), this escalates to code execution and file tampering on the user's machine.

## What Changes

- `start_python_agent_session` accepts an **agent name** (filename stem from `list_python_agents`) instead of a path; Rust resolves it inside `~/.tricki/agents/`, canonicalizes, and refuses anything that resolves outside the directory (symlinks included).
- `import_python_agent` and `save_agent_template` no longer take paths from the webview: Rust opens the native file dialog itself (`tauri-plugin-dialog` from the Rust side) so only a path the user picked in an OS dialog is used. Import refuses to overwrite an existing agent unless the user confirms.
- Remove any capability/permission in `src-tauri/capabilities/` that exposes these paths beyond what is needed.

## Non-goals

- Sandboxing the Python process (see `align-python-agent-trust-model`).
- CSP changes (see `harden-desktop-csp`).

## Acceptance Criteria

- `start_python_agent_session` with `../../etc/x`, an absolute path, or a symlink pointing outside the agents dir fails with a typed error and spawns nothing.
- `save_agent_template` / `import_python_agent` cannot be driven to an arbitrary path by JS alone; cancelling the dialog returns a `cancelled` result.
- Importing a file whose name already exists requires explicit confirmation.
- Unit tests for path resolution (traversal, absolute, symlink, valid name).

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `desktop-native`: adds the Python agent filesystem boundary requirement.

## Impact

- `apps/desktop/src-tauri/src/agents/python_commands.rs`, `loader.rs`
- `apps/desktop/src/services/native/python-agent.service.ts`, `useAgentGame` / Settings & Game pages callers
- `test-vectors/ipc/` fixture for `start_python_agent_session` args (`agentName`)
