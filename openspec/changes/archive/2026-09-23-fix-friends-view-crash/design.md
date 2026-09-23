## Context

Opening the Friends view crashes the entire application into a blank white screen due to concurrent calls to `useFriends()`. See `proposal.md` for motivation and root cause.
Existing architecture utilizes Zustand stores (`friends.store.ts`), pure service facades (`supabase.service.ts`), and page-level views in `apps/desktop` and `apps/web`. Currently, neither store reference counts subscriptions nor do route views contain React Error Boundaries to prevent total tree unmounting.

## Goals / Non-Goals

**Goals:**
- Eliminate the blank screen crash by preventing redundant or late `.on('postgres_changes', ...)` registrations on Supabase Realtime channels.
- Implement robust reference counting (`subscribersCount`) in `friends.store.ts` across desktop and web applications.
- Make `supabase.service.ts` `subscribeToChanges` defensive and idempotent.
- Introduce reusable `ErrorBoundary` components guarding top-level routing and view rendering with styled recovery UI.
- Update workspace package versions to `v0.5.0` (minor bump) and prepare git tag release notes.

**Non-Goals:**
- Modifying PostgreSQL database schema or Supabase RLS policies (the backend tables and policies are correct and functioning).
- Rewriting the friendship UI or adding new friendship features (e.g. blocking, direct messaging).

## Decisions

### Decision 1: Reference-Counted Subscriptions in `friends.store.ts`
- **Choice:** Maintain `subscribersCount: number` in `useFriendsStore`.
- **Rationale:** Multiple components in the UI tree legitimately need friendship updates at the same time (e.g., `App.tsx` needs pending request counts for navigation badges, while `FriendsPage` renders full friend rosters and interactive requests). A reference counter allows any number of components to call `subscribe(userId)` safely. Only the first consumer creates the underlying Realtime channel ($N=1$), subsequent consumers increment the counter, and only the last unmounting consumer ($N=0$) tears down the channel.
- **Alternatives Considered:**
  - *Only subscribing in `App.tsx`*: Fragile; if a user opens a view directly or components are refactored, the view could lose real-time updates.
  - *Creating unique channel names per component*: Wastes network connections and creates multiple duplicate WebSocket channels for the same user.

### Decision 2: Defensive Channel Management in `supabase.service.ts`
- **Choice:** In `supabaseService.friendships.subscribeToChanges`, check if a channel with the specified name already exists in the client's internal channels list. If it exists and is already subscribed, remove or clean it up before creating a fresh channel, and wrap channel event attachment in defensive checks.
- **Rationale:** Protects against race conditions or abnormal re-renders where a channel might still be lingering in Supabase's client cache.
- **Alternatives Considered:**
  - *Ignoring errors in `.on()`*: Supabase's library throws a synchronous Error, crashing call sites unless wrapped or prevented. Prevention is cleaner and prevents corrupted channel state.

### Decision 3: Declarative React Error Boundary Hierarchy
- **Choice:** Create an `ErrorBoundary` component with dark-theme styling, error details logging, and a recovery mechanism (resetting state and returning to safe views like `'home'`). Wrap the dynamic view switcher in `App.tsx` as well as the root application container.
- **Rationale:** React 19 unmounts the entire root component tree upon encountering an uncaught render or lifecycle error. Route-level boundaries isolate failures to the active tab/card, preserving the navigation bar and app shell.
- **Alternatives Considered:**
  - *Global `window.onerror`*: Does not prevent React from unmounting the component tree once an error reaches React's internal reconciler.

### Decision 4: Minor Version Bump to `v0.5.0`
- **Choice:** Bump version from `0.4.0` to `0.5.0` across workspace packages:
  - `package.json`
  - `apps/desktop/package.json`
  - `apps/web/package.json`
  - `src-tauri/tauri.conf.json`
  - `src-tauri/Cargo.toml`
- **Rationale:** Complies directly with user request to bump minor version for this release.

## Risks / Trade-offs

- **[Risk] State desynchronization if `subscribersCount` gets out of sync on hot-reloading** → **Mitigation:** Handle subscriber count cleanup reliably in React `useEffect` cleanups and reset count on `cleanup()` or user logout.
- **[Risk] Memory leak if an unmounted component fails to call its unsubscribe cleanup** → **Mitigation:** Custom hook `useFriends` wraps subscription in standard React lifecycle `useEffect` with strict returned cleanup functions.
