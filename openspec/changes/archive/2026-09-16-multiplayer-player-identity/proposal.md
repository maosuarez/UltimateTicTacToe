## Why

Online multiplayer rooms identify players by their display `name` instead of a unique id, in the shared MQTT-based protocol used by `apps/desktop`, `apps/web`, and `apps/mobile`. Live cross-client testing (desktop/web/mobile playing each other) confirmed that when two players share a name — including the very common case of both leaving the "Player" default untouched — their ready-state and self-identification get silently conflated: marking one player ready flips both roster entries to ready, and each client's "which entry is me" lookup can resolve to the wrong player. This breaks the room lobby for a scenario real users will routinely hit.

## What Changes

- Add a unique per-connection player id, generated client-side when creating or joining a room, distinct from the player's display `name`.
- **BREAKING**: Extend the `GameMsg` protocol's `host_joined`/`player_joined`/`ready` message shapes and the `RoomPlayer` type (in `packages/types`) with a required `playerId` field. All three apps' message producers and consumers must be updated together, since they share one wire protocol over the same MQTT topic.
- Replace every place that currently keys off `name` for player identity — `players.find(p => p.name === myName)`, `network.store`'s `setPlayerReady(name, ready)`, and the room-player list's render key — with lookups/updates keyed by `playerId`.
- Keep `name` purely as a display label; two players may still share a display name without any functional impact.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `multiplayer`: the "Pluggable Transport Abstraction" room/session model gains a player-identity requirement — room membership, readiness, and self-identification must key off a unique player id, not the display name.

## Impact

- `apps/desktop/src/types/network.types.ts`, `apps/web/src/types/network.types.ts`, `apps/mobile/src/types/network.types.ts`: `RoomPlayer`, `GameMsg` (`host_joined`, `player_joined`, `ready` variants) — these are deliberately per-app mirrors, not a shared `packages/types` module, but their shapes must stay in lockstep since all three speak the same wire protocol over one MQTT topic.
- `apps/desktop/src/hooks/useOnlineGame.ts`, `apps/web/src/hooks/useOnlineGame.ts`, `apps/mobile/src/hooks/useOnlineGame.ts`: message construction and the `me`/opponent lookups.
- `apps/desktop/src/stores/network.store.ts`, `apps/web/src/stores/network.store.ts`, `apps/mobile/src/stores/network.store.ts`: `setPlayerReady`, `addPlayer`, and any other name-keyed state updates.
- `apps/desktop/src/pages/LobbyPage.tsx`, `apps/web/src/app/online/page.tsx`, `apps/mobile/src/screens/OnlineScreen.tsx`: roster rendering (`key={p.name}` → `key={p.playerId}`) and the `me`/opponent lookups.
- No database/Supabase schema changes; this is purely in-memory/wire-protocol state, not persisted.
- **BREAKING** in the sense that an old client and a new client would disagree on message shape over the same MQTT topic — acceptable here since all three apps ship together from this monorepo and there is no independent version skew in production.
