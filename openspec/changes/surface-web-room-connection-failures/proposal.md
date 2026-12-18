# Proposal

> Priority: **P0**. Source: web app review 2026-12-18. Order: 3 of 13 (web review set). Depends on: none. Edits the same files as: `honor-match-time-controls` (`useOnlineGame`, `network.store`); do not run them in parallel.

## Why

When the broker connection fails, the lobby shows a green "Online" chip while the player waits for an opponent who can never arrive. `lobby/page.tsx` only treats `connecting` and `idle` as not connected, so `error` and `disconnected` fall through to "Online" (reproduced by making `/api/mqtt-config` fail). Joining a room code that does not exist also waits forever, because `joinRoom` subscribes to any topic and never checks for a reply.

## What Changes

- Give every connection status its own lobby state: connecting, online, reconnecting, failed.
- On failure, show the reason with Retry and Leave actions.
- A joiner who receives no `room_state` from a host within 10 seconds sees "Room not found or host is away" with Retry and Back to Join.
- Disable ready, start and chat while not connected.
- If publishing the public room listing fails, tell the host that the room is not listed, and keep the code usable.

## Non-goals

- Changing the wire protocol or the broker credentials (see `scope-multiplayer-broker-credentials`).
- Reconnection during an active match, beyond showing its true status.

## Acceptance Criteria

- With `/api/mqtt-config` returning 500, the lobby shows a failed state and Retry; it never shows "Online".
- Retry succeeds once the endpoint recovers, without leaving the page and with the same room code.
- Joining an unknown code shows the not-found state after 10 seconds.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/web`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `multiplayer`: adds connection status reporting and unanswered-join handling.

## Impact

- `apps/web/src/app/lobby/page.tsx` (over 150 lines: split the idle, waiting and failed states into components)
- `apps/web/src/hooks/useOnlineGame.ts`, `src/stores/network.store.ts`, `src/services/transport/ws.service.ts`
- `apps/web/src/locales/en.json`, `es.json`
