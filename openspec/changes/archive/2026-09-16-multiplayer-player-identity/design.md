## Context

See proposal.md - Why. The room/lobby state model (`RoomPlayer`, `GameMsg`) is duplicated per app (`apps/{desktop,web,mobile}/src/types/network.types.ts`) rather than shared via `packages/types`, by prior deliberate choice — it describes the MQTT wire protocol, not core game domain state. All three copies must stay structurally identical since desktop/web/mobile join the same MQTT topic and exchange the same envelopes (see `apps/*/src/services/transport/ws.service.ts`'s `TOPIC_PREFIX` contract).

A related bug — the MQTT self-echo filter in `ws.service.ts` using the display name as the connection id — was already fixed in the `multi-platform-distribution` change (each `useOnlineGame.ts`'s `createRoom`/`joinRoom` now calls `wsService.connect()` with a fresh `crypto.randomUUID()`/`newId()`). That fix only deduplicates *messages at the transport layer*; it does not give the *application layer* (room roster, readiness, chat attribution) a stable per-player identity. This change addresses that remaining layer.

## Goals / Non-Goals

**Goals:**
- Every `RoomPlayer` entry and every room-membership `GameMsg` variant carries a `playerId` that uniquely identifies one connection for the lifetime of a room.
- `me`/opponent lookups, readiness updates, and roster rendering keys all switch from `name` to `playerId`.
- Behavior is identical to today whenever names happen to be unique (the common case already covered by existing tests) — this only fixes the duplicate-name case.

**Non-Goals:**
- Persisting player identity beyond a single room session (no accounts-for-anonymous-players work; signed-in Supabase `userId`, when present, is a separate concern already carried in `RemoteMatch` and out of scope here).
- Changing the MQTT transport, topic naming, or the already-fixed connection-level echo filter.
- Reconciling `apps/desktop`'s `LobbyPage.tsx`/room model with the (currently stale relative to MQTT) `openspec/specs/multiplayer/spec.md` sections on Azure WebPubSub/state-hash resync — out of scope; this change only adds the new player-identity requirement.

## Decisions

- **Generate `playerId` once, at `createRoom`/`joinRoom` time, reusing the same value already generated for the transport connection id.** `useOnlineGame.ts`'s `createRoom`/`joinRoom` already calls `wsService.connect(crypto.randomUUID())` (web/desktop) or `wsService.connect(newId())` (mobile) per the prior fix. Capture that generated id in a local variable and reuse it both as the transport connection id and as the `playerId` sent in `host_joined`/`player_joined`, instead of generating it twice. This keeps "one client session ↔ one id" as a single source of truth rather than introducing a second independent id.
  - *Alternative considered*: derive `playerId` from the Supabase `userId` when signed in, falling back to a random id for guests. Rejected for this change — it would special-case signed-in vs. guest players in the lobby protocol for no behavioral benefit (the id only needs to be unique per connection, not stable across sessions), and would reintroduce a "some players have this field, some don't" branch identical in spirit to the bug being fixed. Can be revisited separately if a future feature needs cross-session identity.
- **Add `playerId` as a required field on `RoomPlayer` and on the `host_joined`/`player_joined`/`ready` message variants, not a new message type.** Keeps the wire protocol change minimal and mechanical: every producer of these three variants gains one field, every consumer reads it instead of `name` for identity purposes.
- **`room_state` and `move`/`chat`/`game_started` messages are unaffected.** `room_state` already carries the full `RoomPlayer[]` (which now includes `playerId`); `move`/`game_started` never referenced player identity; `chat`'s `from` field stays a display name since chat attribution is cosmetic, not identity-bearing.
- **Update all three apps' `network.types.ts`, `network.store.ts`, `useOnlineGame.ts`, and lobby UI in one change**, not incrementally per-app. Because desktop/web/mobile share one MQTT topic and message shape, a partial rollout (e.g. web updated, mobile not) would mean a mobile client's un-keyed `player_joined` message is missing a field the updated web host now expects — safest to land as one atomic change across all three.

## Risks / Trade-offs

- [Any future client that still sends the old (no-`playerId`) message shape breaks against an updated host] → All three apps live in this monorepo and ship together; there is no independently-versioned client in production today, so this is acceptable. If that ever changes, `playerId` should become optional with a synthesized fallback (e.g. `name` itself) rather than required.
- [Touching three near-duplicate files per concern (types/store/hook/UI × 3 apps) is repetitive and risks drift] → Mitigated by keeping the change mechanical (one field, straight substitution of `name` for `playerId` in identity-lookup call sites) and by task-checklist verification per app rather than trying to unify the files into a shared package in this change.

## Open Questions

(none)
