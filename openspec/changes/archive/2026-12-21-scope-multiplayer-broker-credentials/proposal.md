# Proposal

> Priority: **P1 — security**. Source: web app review 2026-12-18. Order: separate track (web review set). Depends on: `surface-web-room-connection-failures`; can run on its own after it. Edits the same files as: `honor-match-time-controls` (`useOnlineGame`); do not run them in parallel.

## Why

All players share one permanent broker login. `GET /api/mqtt-config` returns it to anyone, without signing in. Desktop and mobile receive the same kind of credential at build time, so it can be extracted from the installers. Depending on the broker's permissions, whoever has it could listen to or publish in other players' rooms: read chat, or send false moves and results. Ranked results are protected by the server functions; chat, lobbies and guest matches are not.

## What Changes

- Issue short-lived broker credentials per user and per room from a server endpoint that requires a Supabase session (guests have one).
- Limit each credential to publishing and subscribing in that room or match.
- Move web, desktop and mobile to the new endpoint.
- **BREAKING:** once supported clients have moved, remove `/api/mqtt-config` and the build-time credentials, and change the shared password.

> Decision (project owner, 2026-12-18): use temporary credentials to control who can enter the multiplayer server.

## Non-goals

- Making guest matches server-authoritative.
- End-to-end encryption of chat.
- Changing the broker provider.

## Acceptance Criteria

- A request without a valid session gets 401 and no credential.
- A credential for room A cannot subscribe or publish in room B.
- An expired credential cannot open a new connection, and a long match continues without losing moves.
- No broker password exists in web responses, desktop installers or the mobile bundle.
- Type checks and tests pass in all three apps.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `multiplayer`: adds scoped broker access.

## Impact

- A new route in `apps/web/src/app/api/`, the removal of `mqtt-config/route.ts`
- `ws.service.ts` in web, desktop and mobile
- Broker configuration, hosting environment variables, `release.yml` secrets, `docs/`
