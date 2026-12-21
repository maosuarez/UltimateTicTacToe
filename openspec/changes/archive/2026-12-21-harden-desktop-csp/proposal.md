# Proposal

> Priority: **P0 — security**. Source: technical evaluation 2026-12-18, finding #2 (CSP part). Order: 7 of 14.

## Why

`apps/desktop/src-tauri/tauri.conf.json` sets `script-src 'self' 'unsafe-inline'`. Inline script execution means a single HTML injection (e.g. a username, chat message or tournament name rendered unsafely) becomes JavaScript execution in a webview that can `invoke` native commands — including the Python agent runner. `apps/desktop/index.html` only loads `<script type="module" src="/src/main.tsx">`, so the production bundle does not need inline scripts.

## What Changes

- Remove `'unsafe-inline'` from `script-src` in the desktop CSP. Keep `style-src 'unsafe-inline'` (Tailwind/runtime styles) for now, documented as an accepted risk.
- Add `object-src 'none'`, `base-uri 'self'` and `frame-ancestors 'none'`.
- Add a CI check (Rust test or script) that fails if `script-src` contains `'unsafe-inline'` or `'unsafe-eval'`.
- Audit rendering of user-controlled strings for `dangerouslySetInnerHTML`; none should remain without sanitization.

## Non-goals

- Web (`apps/web`) CSP — separate deployment, review separately.
- Removing `'unsafe-inline'` from `style-src`.

## Acceptance Criteria

- `tauri.conf.json` `script-src` is `'self'` only; the built app starts and all screens work (`pnpm tauri build` + smoke test of login, game, builder, tournaments, OAuth deep link).
- Dev mode (`pnpm tauri dev`) still works (Tauri injects dev CSP nonces/hashes automatically; verify).
- CI check fails when `'unsafe-inline'` is reintroduced into `script-src`.
- `grep -rn dangerouslySetInnerHTML apps/desktop/src` shows no unsanitized usage.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `desktop-native`: adds the webview content security requirement.

## Impact

- `apps/desktop/src-tauri/tauri.conf.json`
- CI (`.github/workflows/ci.yml`) or a Rust test reading the config
