# Proposal

> Priority: **P2**. Source: design review of the three apps 2026-12-18. Order: 18 of 20 (design review set). Depends on: `enlarge-mobile-touch-targets`, `complete-mobile-local-match-result`, `show-mobile-errors-and-retry`. Edits the same files as: `translate-mobile-app`; do not run them in parallel.

## Why

Some mobile details differ from the other apps or are wrong. Sign-in accepts only an email, while web and desktop also accept a username, and there is no "Forgot password". Home asks signed-in players to sign in. Settings shows version 1.0.0 although the app is 0.6.2. Icons are text symbols that change with the phone's font, and on tablets lists stretch across the whole screen.

## What Changes

- Accept a username or an email at sign-in, and add the password reset request.
- Show the sign-in hint only to guests.
- Keep the shown version equal to the package version.
- Draw icons with the existing `react-native-svg`.
- Limit the content width on tablets.

## Non-goals

- A tablet-specific layout.

## Acceptance Criteria

- A player can sign in on mobile with their username.
- The version in Settings matches `package.json`.
- Icons look the same on Android and iOS.
- `pnpm typecheck` and `pnpm test` pass in `apps/mobile`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `mobile-native`: sign-in parity and accurate information.

## Impact

- `LoginScreen`, `HomeScreen`, `SettingsScreen`, `TabBar`, `supabase.service`, `app.json` or `app.config`, and the version script
