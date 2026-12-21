# Tasks

- [x] 1. Update CSP in `tauri.conf.json` (drop `'unsafe-inline'` from `script-src`; add `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`).
- [x] 2. Add a Rust test (or CI step) parsing `tauri.conf.json` and asserting the policy.
- [x] 3. Audit `dangerouslySetInnerHTML` and other HTML sinks in `apps/desktop/src`.
- [ ] 4. Smoke test `pnpm tauri dev` and a release build: login (incl. OAuth deep link), game, AI builder, tournaments, settings. Check the devtools console for CSP violations.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
