## 1. Protocol types

- [x] 1.1 Add a required `playerId: string` field to `RoomPlayer` and to the `host_joined`/`player_joined`/`ready` `GameMsg` variants in `apps/desktop/src/types/network.types.ts`, `apps/web/src/types/network.types.ts`, and `apps/mobile/src/types/network.types.ts`; verify `tsc --noEmit` fails in each app until call sites are updated (confirms every producer/consumer needed a change), then passes once tasks 2-4 are done.

## 2. Desktop

- [x] 2.1 In `apps/desktop/src/hooks/useOnlineGame.ts`, capture the id already generated for `wsService.connect(crypto.randomUUID())` in `createRoom`/`joinRoom`, include it as `playerId` in the `host_joined`/`player_joined` messages, and store it (e.g. alongside `myName`) in `network.store.ts` so it's available for later lookups.
- [x] 2.2 In `apps/desktop/src/stores/network.store.ts`, change `setPlayerReady` to take and match on `playerId` instead of `name`; update `addPlayer`/`sendReady` call sites accordingly.
- [x] 2.3 In `apps/desktop/src/pages/LobbyPage.tsx` (and any other room-roster UI), change the `me = players.find(...)` lookup and the roster list's render key from `name` to `playerId`.
- [x] 2.4 Verify `pnpm --filter desktop tsc --noEmit` passes and existing desktop online-multiplayer tests (if any) still pass.

## 3. Web

- [x] 3.1 Apply the same `playerId` plumbing as 2.1 to `apps/web/src/hooks/useOnlineGame.ts` (capture the `crypto.randomUUID()` already generated in `createRoom`/`joinRoom`, send it as `playerId`, store it in `network.store.ts`).
- [x] 3.2 Apply the same `setPlayerReady`/`addPlayer` change as 2.2 to `apps/web/src/stores/network.store.ts`.
- [x] 3.3 Apply the same `me` lookup and render-key change as 2.3 to `apps/web/src/app/online/page.tsx`.
- [x] 3.4 Verify `pnpm --filter web tsc --noEmit` (or `npx tsc --noEmit` in `apps/web`) passes.

## 4. Mobile

- [x] 4.1 Apply the same `playerId` plumbing as 2.1 to `apps/mobile/src/hooks/useOnlineGame.ts` (capture the `newId()` already generated in `createRoom`/`joinRoom`, send it as `playerId`, store it in `network.store.ts`).
- [x] 4.2 Apply the same `setPlayerReady`/`addPlayer` change as 2.2 to `apps/mobile/src/stores/network.store.ts`.
- [x] 4.3 Apply the same `me` lookup and render-key change as 2.3 to `apps/mobile/src/screens/OnlineScreen.tsx`.
- [x] 4.4 Verify `pnpm --filter mobile exec tsc --noEmit` passes.

## 5. Cross-client verification

- [x] 5.1 Verify live, with two clients both left at the default "Player" name (the exact scenario that failed before this change): create a room on one client, join from another, mark only the joiner ready, and confirm only the joiner's roster entry shows ready on both clients (the host's entry stays not-ready). Repeat for host-only ready.
- [x] 5.2 Verify a full match still plays correctly end-to-end with duplicate names after both are marked ready (game starts, moves sync in both directions) — regression check that the identity fix didn't disturb gameplay sync.
- [x] 5.3 Verify the pre-existing "distinct names" path still works unchanged (no regression for the common case).

## 6. Spec sync

- [x] 6.1 Run the OpenSpec sync workflow to merge this change's delta spec (`multiplayer`) into `openspec/specs/`; verify `openspec validate` passes with no outstanding deltas.
- [x] 6.2 Archive the `multiplayer-player-identity` change once all of the above are verified.
