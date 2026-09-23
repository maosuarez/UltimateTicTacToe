## Context

Several multiplayer, social, and leaderboard features exhibit desynchronization or visual bugs across the desktop and web clients:
- `public.rooms` was never added to the PostgreSQL `supabase_realtime` publication. While `supabaseService.rooms.subscribeToWaiting` establishes a channel listener on `public:rooms`, PostgreSQL never publishes change payloads over the websocket, forcing users to manually reload the Join Game page to see new rooms.
- Desktop `JoinPage.tsx` displays outdated `EU` and `NA` region filter chips that perform no action and confuse users, whereas web already cleaned them up.
- In `RankingPage.tsx`, the top 3 players are rendered as podium cards. Below the podium and table, the current user's standing is pinned unconditionally via `{myEntry && (...) }`. If the user is in 3rd place (or 1st/2nd), they appear twice: once on the podium and once in the pinned row immediately beneath it.
- `public.friendships` lacks realtime publication, and `sendRequest` executes a strict case-sensitive exact match query on `profiles.username`, causing friend requests to fail on mixed casing or requiring manual page refresh.

## Goals / Non-Goals

**Goals:**
- Add `public.rooms` and `public.friendships` to the `supabase_realtime` publication with `REPLICA IDENTITY FULL` via a new SQL migration.
- Remove obsolete `EU` and `NA` region chips from desktop `JoinPage.tsx` and implement accurate filtering for `All`, `Blitz`, `Rapid`, and `Ranked`.
- Prevent duplicate ranking display in `RankingPage.tsx` by highlighting the user's card directly when they are on the podium (ranks 1–3) and only rendering the pinned footer when `myEntry.rank > 3`.
- Upgrade `sendRequest` to use case-insensitive (`ilike`), trimmed username matching.
- Add realtime friend request invalidation so incoming requests and friendship state updates appear live.

**Non-Goals:**
- Creating custom regional clusters or latency-based matchmaking.
- Changing in-match WebSocket transport or Azure WebPubSub.
- Introducing a chat system to the friends interface.

## Decisions

### 1. PostgreSQL Publication, Replica Identity & Rooms Read Policy
- **Choice**: Migration `20260923044231_realtime_rooms_and_friendships.sql`:
  - Set `REPLICA IDENTITY FULL` on `public.rooms` and `public.friendships`.
  - Add both tables to `supabase_realtime`, guarded so it is a no-op where the publication does not exist and skips tables already added (e.g. from the dashboard).
  - Replace `rooms_select_waiting` (`USING (status = 'waiting')`) with `rooms_select_all` (`USING (true)`).
- **Rationale**:
  - Realtime evaluates each UPDATE's new row against the SELECT policy, so with the waiting-only policy the `waiting → playing` update made on join was never delivered and joined rooms stayed listed. `listWaiting` already filters on `status = 'waiting'`, and a room row only holds a code, host name/elo and time control.
  - With RLS enabled, Realtime DELETE (and UPDATE old-record) payloads carry only the primary key regardless of replica identity. Clients therefore key room removals on `id`, not `code`, and friendship deletions arrive unfiltered with only the friendship id.

### 1b. Client Realtime Handling
- `subscribeToWaiting(onInsert, onDelete(id), onUpdate)`: the Join page upserts by `id` (an insert can race the initial `listWaiting`, and an update can arrive for an unlisted room) and merges the initial fetch with rooms delivered before it resolved.
- `friends.subscribeToChanges(userId, onChange)`: INSERT/UPDATE bindings filtered by `requester_id` and `addressee_id`; one unfiltered DELETE binding. The store refetches on INSERT/UPDATE, and on DELETE only when the id is one of its own friendships or requests.

### 2. Join Page Filter Alignment
- **Choice**: Match web's filter taxonomy: `['all', 'All']`, `['blitz', 'Blitz']`, `['rapid', 'Rapid']`, `['ranked', 'Ranked']`.
- **Filtering Logic**:
  - `blitz`: `r.timeControl === 'blitz'`
  - `rapid`: `r.timeControl === 'rapid'`
  - `ranked`: `r.isPublic === true` (implemented on both desktop and web; previously a no-op on both)
- **Rationale**: Eliminates non-existent server regions and ensures uniform UI behavior between desktop and web.

### 3. Ranking Podium Deduplication & Identity Highlight
- **Choice**:
  - Pass the current user's profile ID to `PodiumCard`. If `entry.profile.id === currentUserId`, render a "YOU" badge chip on the podium card and add a subtle glowing border.
  - In `RankingPage.tsx`, render the pinned footer row only when `myEntry && myEntry.rank > 3`.
- **Rationale**: Eliminates redundant rows when top players view the leaderboard while ensuring users ranked 4th or lower still have their pinned standing visible.

### 4. Case-Insensitive Friend Requests & Realtime Social Subscriptions
- **Choice**:
  - In `supabaseService.friends.sendRequest`, query `profiles` using `.ilike('username', …)` on the trimmed name with LIKE metacharacters (`\`, `%`, `_`) escaped, so an underscore in a username matches only itself. When several names differ only by case, the exact-case match wins; no match fails with `USER_NOT_FOUND`.
  - In `friends.store.ts`, subscribe to `postgres_changes` on `friendships` filtered by `requester_id` or `addressee_id` to trigger `fetchFriends` and `fetchRequests` automatically.

## Risks / Trade-offs

- **[Risk] High volume of Realtime events for rooms** → *Mitigation*: Only waiting rooms broadcast, and rooms transition out of waiting status as soon as a match starts, keeping traffic lightweight.
- **[Risk] Case-insensitive collision in username query** → *Mitigation*: `public.profiles.username` enforces uniqueness; case-insensitive search with `ilike` safely resolves the exact account.
- **[Trade-off] Rooms readable in every status** → Codes and host names of rooms in progress or finished become readable; they are low-sensitivity and were already exposed while waiting.
- **[Known gap] Pinned ranking row for ranks 4–50** → The pinned "My position" row comes from the same top-50 list, so users ranked 4–50 appear both in the list and pinned. Only the podium duplication is addressed here.

