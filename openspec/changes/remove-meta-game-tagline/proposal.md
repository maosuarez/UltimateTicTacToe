# Proposal

## Why

The brand header shown on authentication screens reads "Ultimate" / "Tic Tac Toe — the meta-game". The "— the meta-game" suffix is unwanted product copy; the wordmark should read simply "Ultimate" / "Tic Tac Toe", consistently on every platform.

## What Changes

- Remove the " — the meta-game" suffix from the brand header caption, leaving exactly "Tic Tac Toe".
- Apply on every screen that renders this header:
  - Desktop: `LoginPage`.
  - Web: `ViewLogin`, `/account`, `/confirmed`, `/reset-password`.
  - Mobile: `LoginScreen`.
- Codify the brand header copy as a cross-platform UI requirement so it does not drift again.

## Non-goals

- No change to the logo tile ("U"), the "Ultimate" title, layout, styles, spacing or tokens.
- No i18n of the caption (it is a brand name, not translated copy).
- No changes to auth flows, tabs or any other text.

## Acceptance Criteria

- The caption under "Ultimate" reads exactly "Tic Tac Toe" on desktop, web (all four screens) and mobile.
- `grep -rn "meta-game" apps/` returns no matches in source.
- Visual layout of the brand header is otherwise unchanged.
- `pnpm tsc --noEmit` passes for affected apps.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `ui-design-system`: adds a requirement defining the canonical authentication brand header copy ("Ultimate" / "Tic Tac Toe") across desktop, web and mobile.

## Impact

- `apps/desktop/src/pages/LoginPage.tsx`
- `apps/web/src/components/auth/ViewLogin.tsx`
- `apps/web/src/app/account/page.tsx`
- `apps/web/src/app/confirmed/page.tsx`
- `apps/web/src/app/reset-password/page.tsx`
- `apps/mobile/src/screens/LoginScreen.tsx`
- No API, store, service, Rust or dependency impact.
