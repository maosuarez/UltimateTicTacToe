# Proposal

> Priority: **P1**. Source: design review of the three apps 2026-12-18. Order: 10 of 20 (design review set). Depends on: `fix-desktop-dialog-backgrounds`. Edits the same files as: `honor-match-time-controls`, `surface-agent-move-failures`, `refresh-rating-after-online-match` (`GamePage.tsx`); do not run them in parallel.

## Why

The desktop app shows information that is not true. The match panel always says "Local mode", "0 ms" and "Zero latency", even online, with invented signal bars (`GamePage.tsx:564-584`). The lobby shows a green "Online" while it is still connecting. Turning off "Confirm resignation" does nothing, because the setting is never read. The resign text for online games says that both players are defeated, and the result shows no duration.

## What Changes

- Show the real mode and connection state in the match panel, and remove the invented latency.
- Use the connection states of `surface-web-room-connection-failures` in the desktop lobby, with Retry.
- Respect "Confirm resignation" in local and AI games; online games always ask.
- Correct the resign text and show the real duration of the game.
- Make the Enter shortcut shown on Start Match work.

## Non-goals

- Measuring latency.
- Web, which has its own changes.

## Acceptance Criteria

- An online game never says "Local".
- With the server unreachable, the lobby says so and offers Retry.
- With the setting off, resigning a local game does not ask.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/desktop`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `desktop-native`: real status and resignation setting.

## Impact

- `apps/desktop/src/pages/GamePage.tsx`, `pages/LobbyPage.tsx`, `App.tsx`, `hooks/useOnlineGame.ts`, `stores/network.store.ts`
