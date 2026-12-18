# Tasks

- [x] 1. Rewrite the isolation paragraph and the `torch/tensorflow` rule in `docs/agent-interface.md`; grep docs/README/specs for "aislad", "isolated", "sandbox" and fix every false claim.
- [x] 2. Add the persisted acknowledgement flag (settings store, persisted in the webview) and a trust warning dialog (≤150 lines) shown before the first Python session; i18n keys.
- [x] 3. Show the warning on import of files from outside `~/.tricki/agents/`.
- [x] 4. Review `src/services/` (desktop, web, mobile) to confirm no `.py` upload/download path exists; document in the PR.
- [x] 5. `pnpm tsc --noEmit`.
- [ ] 6. Manual: first-run warning accept/decline.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
