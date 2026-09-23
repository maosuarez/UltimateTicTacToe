## Why

Several live multiplayer, leaderboard, and social features across desktop and web suffer from broken realtime propagation and UI anomalies:
1. When viewing the "Join Game" screen, available public rooms do not update dynamically when another player creates or closes a room, forcing users to reload manually. This occurs because the `public.rooms` table was never added to the PostgreSQL `supabase_realtime` publication, causing Supabase Realtime websocket subscriptions (`subscribeToWaiting`) to never receive change events.
2. The desktop Join Game filter bar contains meaningless `EU` and `NA` region chips (vestiges of an early mockup), whereas games are global and have no regional partitioning.
3. In the Global Ranking view (`RankingPage.tsx`), if the current user ranks in the top 3 (podium), the page renders their podium card and then duplicates them in a pinned "My position" row below the podium, causing redundant visual repetition.
4. Friend requests do not broadcast in realtime because `public.friendships` was not added to `supabase_realtime`, and username search in `sendRequest` is case-sensitive, making adding friends fragile.

Enabling PostgreSQL realtime publications for rooms and friendships, removing dead region filters, and fixing the ranking view duplication will deliver a smooth, responsive multiplayer and social experience.

## What Changes

- **Supabase Realtime for Rooms & Friendships**:
  - Add `public.rooms` and `public.friendships` to the `supabase_realtime` publication with `REPLICA IDENTITY FULL` in a new Supabase migration.
  - Ensure `subscribeToWaiting` in desktop and web immediately receives INSERT, UPDATE, and DELETE notifications when rooms are created, joined, or closed.
- **Join Game Filter Cleanup**:
  - Remove defunct `['eu', 'EU']` and `['na', 'NA']` chips from `JoinPage.tsx` on desktop, aligning with web.
- **Ranking Podium Deduplication**:
  - In `RankingPage.tsx` (desktop and web), suppress the pinned "My position" footer row if the user's rank is $\le 3$ (already visible in the podium).
  - Add a distinct "YOU" badge or highlight directly to the user's podium card when they rank in the top 3.
- **Robust Social Friend Requests**:
  - Update `sendRequest` in `supabase.service.ts` to perform trimmed, case-insensitive lookup (`ilike`) on `profiles.username`.
  - Wire realtime subscription in `useFriendsStore` so incoming friend requests, acceptances, and deletions update the Friends view live without manual refresh.

## Capabilities

### New Capabilities
<!-- None; enhances existing cloud-backend and ui-design-system capabilities -->

### Modified Capabilities
- `cloud-backend`: Add requirements for realtime publication of public game rooms and friendships, and case-insensitive friend request lookups.
- `ui-design-system`: Add requirements for clean match filter taxonomy (removing mock region tags) and deduplicated personal ranking placement in leaderboard views.

## Non-Goals
- Changing Azure WebPubSub in-match move transport protocols.
- Introducing geographic server clustering or CDN matchmaking regions.
- Re-architecting friendship relationship models beyond realtime notifications and case-insensitivity.

## Acceptance Criteria
- Creating a public room from one client immediately renders that room in the Join Game view of other connected clients without manual page refresh.
- Deleting or joining a waiting room removes it in realtime from other clients' waiting lists.
- Desktop Join Game filter bar contains only valid match criteria (`All`, `Blitz`, `Rapid`, `Ranked`), matching the web application.
- In Global Ranking, if the authenticated user is #1, #2, or #3, their card on the podium displays a "YOU" indicator, and no redundant duplicate row is rendered below the podium.
- Sending a friend request to a user with any case variation (e.g. `MaoSuarez` vs `maosuarez`) succeeds, and the request appears live on the recipient's Friends screen.

## Impact
- Database: Supabase migration adding `rooms` and `friendships` to `supabase_realtime` with `REPLICA IDENTITY FULL`.
- Desktop App: `apps/desktop/src/pages/JoinPage.tsx`, `apps/desktop/src/pages/RankingPage.tsx`, `apps/desktop/src/services/supabase.service.ts`, `apps/desktop/src/stores/friends.store.ts`.
- Web App: `apps/web/src/app/ranking/page.tsx`, `apps/web/src/services/supabase.service.ts`, `apps/web/src/stores/friends.store.ts`.
