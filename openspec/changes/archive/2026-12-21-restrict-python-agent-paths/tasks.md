# Tasks

- [x] 1. Add `resolve_agent(name) -> Result<PathBuf, _>` in `loader.rs` (reject separators, canonicalize, assert prefix of canonical agents dir). Unit tests: traversal, absolute, symlink, valid.
- [x] 2. Change `start_python_agent_session` to take `agent_name`; update the IPC fixture, TS service and callers. `pnpm tsc --noEmit`.
- [x] 3. Move file selection for `import_python_agent` and `save_agent_template` to Rust-side dialogs (`tauri-plugin-dialog`); return `{ status: 'saved' | 'cancelled' }`; update UI callers.
- [x] 4. Add overwrite confirmation on import.
- [x] 5. Review `src-tauri/capabilities/*.json` and remove unneeded fs/dialog permissions for the webview.
- [x] 6. `cargo test`, `cargo check`, `pnpm tsc --noEmit`.
- [ ] 7. Manual import/save/start flows.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
