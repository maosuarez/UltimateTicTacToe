# Proposal

> Priority: **P1**. Source: design review of the three apps 2026-12-18. Order: 16 of 20 (design review set). Depends on: `surface-web-room-connection-failures` (same connection states). Edits the same files as: `polish-mobile-details`, `translate-mobile-app`; do not run them in parallel.

## Why

When the server fails, the mobile app looks as if the player had no data: Friends says "No friends yet", History "No matches yet", and Profile shows "Guest" with zeros to a signed-in player. `useAsyncData` already returns an error, but these screens ignore it. The online lobby shows "Connection error" without a way to retry, and an unknown room code waits forever. Ranking shows raw database text.

## What Changes

- Show an error with Retry when loading fails, and keep "no data" for when there really is none.
- Keep showing local matches in History when only the cloud fails.
- Add Retry to the lobby, and tell the player when a room does not exist or does not answer.

## Non-goals

- Offline play of online features.

## Acceptance Criteria

- With the server unreachable, no screen claims that the player has no friends, matches or profile.
- Retry loads the data once the connection is back.
- An unknown code shows a message instead of waiting forever.
- `pnpm typecheck` and `pnpm test` pass in `apps/mobile`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `mobile-native`: load and connection failures.

## Impact

- `FriendsScreen`, `HistoryScreen`, `ProfileScreen`, `RankingScreen`, `AchievementsScreen`, `RoomLobby`, `useOnlineGame`, `EmptyState`
