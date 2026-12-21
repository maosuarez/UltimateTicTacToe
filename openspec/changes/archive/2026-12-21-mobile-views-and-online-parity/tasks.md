# Tasks

## 1. Shared mobile foundations

- [x] 1.1 Port user, achievement, friends, api and match types to `apps/mobile/src/types`
- [x] 1.2 Extend mobile `supabase.service.ts` with profile, stats, achievements, friends, rooms and online-match RPCs
- [x] 1.3 Add `useAsyncData` hook and UI primitives (Avatar, ScreenHeader, EmptyState, StatTile, TabBar)

## 2. Views

- [x] 2.1 Ranking, History, Achievements screens
- [x] 2.2 Friends, Profile, Settings screens
- [x] 2.3 Wire screens and tab bar in `App.tsx`; extend `Screen` union

## 3. Online parity

- [x] 3.1 Port network store, game store clock/termination, `GameMsg` types and `useOnlineGame`
- [x] 3.2 Split `OnlineScreen` into `components/online/*` with time control, public rooms, lobby, chat, match and result views
- [x] 3.3 Persist online results (`useOnlineResultSave`)
- [x] 3.4 Unit tests for stores and hook

## 4. Verification and follow-up

- [x] 4.1 `pnpm typecheck` and `pnpm test` pass in `apps/mobile`
- [x] 4.2 Capture screenshots of every new view
- [ ] 4.3 Manual test of online play against a real MQTT broker and Supabase
