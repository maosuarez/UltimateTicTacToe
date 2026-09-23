## 1. Database Realtime Publication Migration

- [x] 1.1 Create migration `supabase/migrations/20260923044231_realtime_rooms_and_friendships.sql` to set `REPLICA IDENTITY FULL` on `public.rooms` and `public.friendships` and add them to the `supabase_realtime` publication. Verify SQL syntax.

## 2. Join Page Filters & Realtime Ingestion

- [x] 2.1 Update `apps/desktop/src/pages/JoinPage.tsx` to remove defunct `EU` and `NA` filters and align filter criteria (`all`, `blitz`, `rapid`, `ranked`) with web. Verify filter buttons render correctly.
- [x] 2.2 Verify `subscribeToWaiting` in desktop and web seamlessly ingests live room insertions, updates, and deletions from Supabase Realtime without manual refresh.

## 3. Global Ranking Podium Deduplication

- [x] 3.1 Update `apps/desktop/src/pages/RankingPage.tsx` to highlight the user's card when in the top 3 podium with a "YOU" badge, and conditionally suppress the pinned footer when `myEntry.rank <= 3`. Verify no duplicate ranking rows appear.
- [x] 3.2 Update `apps/web/src/app/ranking/page.tsx` with identical deduplication and badge logic. Verify parity on web.

## 4. Friends Case-Insensitive Lookup & Realtime Sync

- [x] 4.1 Update `sendRequest` in `apps/desktop/src/services/supabase.service.ts` and `apps/web/src/services/supabase.service.ts` to use `.ilike('username', addresseeUsername.trim())`. Verify sending requests is case-insensitive.
- [x] 4.2 Add a realtime subscription in `friends.store.ts` for desktop and web to re-fetch friends and requests automatically when `friendships` change. Verify incoming requests trigger automatic list refresh.

## 5. Verification & Tests

- [x] 5.1 Run project typechecks with `pnpm -r typecheck` and run tests across desktop and web packages. Verify zero errors.
