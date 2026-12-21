# Proposal

> Priority: **P0**. Source: design review of the three apps 2026-12-18. Order: 3 of 20 (design review set). Depends on: none. Edits the same files as: `restore-guest-session-on-reload` (Create and Join pages), `polish-mobile-details`; do not run them in parallel.

## Why

Web and mobile use the part of the player's email before the @ as their name in online games (`create/page.tsx:95`, `join/page.tsx:169`, `OnlineScreen.tsx:97`). Strangers see it in the public room list, in the lobby and during the match, and it is stored in the match history. It reveals part of a private address, and breaks the existing rule that every screen shows the player's username.

## What Changes

- Use the profile username for room hosts, players and stored matches on web and mobile.
- Wait for the profile instead of falling back to the email, and remove that fallback everywhere, including the web sidebar.

## Non-goals

- Renaming players in matches already stored.
- Changing guest names.

## Acceptance Criteria

- A player whose email starts differently from their username appears only by username in the room list, the lobby, the match and the history of both players.
- No code in the three apps builds a visible name from an email address.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/web`; `pnpm typecheck` and `pnpm test` pass in `apps/mobile`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `ui-design-system`: player names never come from an email.

## Impact

- `apps/web/src/app/create/page.tsx`, `join/page.tsx`, `components/layout/Sidebar.tsx`
- `apps/mobile/src/screens/OnlineScreen.tsx`
