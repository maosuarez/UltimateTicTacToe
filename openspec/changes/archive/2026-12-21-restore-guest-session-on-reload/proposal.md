# Proposal

> Priority: **P0**. Source: web app review 2026-12-18. Order: 2 of 13 (web review set). Depends on: none. Edits the same files as: `honor-match-time-controls` (Create page); do not run them in parallel.

## Why

A guest who reloads the page can no longer start or create a game. `userStore.init` restores the anonymous Supabase session but never sets `isGuest`, which only `enterAsGuest` and `completeOAuth` set. The pages then treat the guest as a registered user and derive the name from `session.email.split('@')[0]`, which is an empty string for anonymous users. In `apps/web/src/app/create/page.tsx` that leaves `isDisabled` true. Settings > Account also shows an empty email marked "verified" instead of the guest view. Reproduced in the browser.

## What Changes

- Derive guest status from the session (`session.isAnonymous`) everywhere, including after a reload, a token refresh and linking an OAuth identity.
- Add one shared hook for the player's display name: profile username, then email prefix, then a non-empty localized fallback. Use it in Create, Join and the sidebar.
- Show "verified" in Settings > Account only when the email is actually confirmed.

## Non-goals

- Changing how guest names are generated.
- Keeping a guest's game across reloads (see `improve-web-local-match-flow`).

## Acceptance Criteria

- Enter as guest, reload `/create`: the Start button is enabled and the guest's username is used in the game.
- Settings > Account shows the guest view, including account linking, after a reload.
- After linking an identity the user is no longer treated as a guest.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/web`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `web-distribution`: adds guest session restoration and the non-empty player name.

## Impact

- `apps/web/src/stores/userStore.ts`, `src/hooks/useAuthSession.ts`
- `apps/web/src/app/create/page.tsx`, `join/page.tsx`, `settings/page.tsx`, `src/components/layout/Sidebar.tsx`
- `apps/web/src/services/supabase.service.ts` (`AuthSession` gains an email-confirmed flag)
