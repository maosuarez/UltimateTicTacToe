# Proposal

> Priority: **P0**. Source: design review of the three apps 2026-12-18. Order: 5 of 20 (design review set). Depends on: none. Edits the same files as: the other desktop changes in this set that edit `App.tsx` or `SettingsPage.tsx`; do not run them in parallel.

## Why

On desktop, a guest who presses Sign In under Settings > Account gets an empty screen. `SettingsPage.tsx:374` calls `navigate('login')`, but `App.tsx` has no `login` screen; the login page appears only when there is no session and no guest. In the same section, Sign Out ends the session at once, while the sidebar asks first.

## What Changes

- Take guests from Settings to the login page, and let them go back to their guest session.
- Ask for confirmation when signing out from Settings, with the same dialog as the sidebar.
- Remove `login` from the screens that can be navigated to, so that the compiler rejects this mistake.

## Non-goals

- Linking a guest's games to a new account (`add-oauth-social-login`).

## Acceptance Criteria

- A guest reaches the login form from Settings, can sign in, and can also cancel and stay a guest.
- Both sign-out buttons ask for confirmation.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/desktop`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `desktop-native`: guest sign-in and sign-out confirmation.

## Impact

- `apps/desktop/src/App.tsx`, `pages/SettingsPage.tsx`, `stores/userStore.ts`
