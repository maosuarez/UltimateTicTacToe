## Why

Opening the Friends ("Amigos") view in both Desktop and Web applications triggers an immediate unhandled exception (`cannot add postgres_changes callbacks for realtime:friendships:<userId> after subscribe()`) that unmounts the entire React component tree, leaving the user with an irrecoverable blank white screen. This occurs because multiple components concurrently mount `useFriends()`, attempting to re-subscribe and register Postgres change listeners on an already active Supabase `RealtimeChannel` without subscription reference counting or lifecycle idempotency. Fixing this crash and introducing robust route-level error boundaries is critical for application reliability, followed by a minor version bump (`v0.5.0`).

## What Changes

- **Idempotent Realtime Friendships Channel Management**: Update `supabase.service.ts` to ensure `subscribeToChanges` safely reuses or distinguishes active channels without attempting to re-attach `.on('postgres_changes', ...)` listeners to an already-subscribed channel.
- **Reference-Counted Friends Store Subscriptions**: Implement reference counting (`subscribersCount`) in `friends.store.ts` (both Desktop and Web) so multiple concurrent consumers (e.g., global layout navigation badge and dedicated `FriendsPage` view) share a single active Realtime subscription without redundant subscription calls or premature unsubscription on component unmount.
- **Route & Page Error Boundary Protection**: Introduce top-level and route-level React Error Boundaries with graceful fallback UI and recovery actions, guaranteeing that an isolated component runtime failure never crashes the application into a blank white screen.
- **Minor Version Release Bump (v0.5.0)**: Bump version from `0.4.0` to `0.5.0` across workspace packages (`package.json`, `apps/desktop/package.json`, `apps/web/package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`) and establish release tagging notes.

## Capabilities

### New Capabilities
<!-- None -->

### Modified Capabilities
- `cloud-backend`: Add requirements for idempotent Supabase Realtime channel subscription management and reference-counted social/friendship state synchronization.
- `ui-design-system`: Add requirements for top-level and route-level React Error Boundary protection preventing whole-window unhandled crash states and providing graceful fallback recovery.

## Impact

- **Affected Code**:
  - `apps/desktop/src/services/supabase.service.ts`
  - `apps/web/src/services/supabase.service.ts`
  - `apps/desktop/src/stores/friends.store.ts`
  - `apps/web/src/stores/friends.store.ts`
  - `apps/desktop/src/hooks/useFriends.ts`
  - `apps/web/src/hooks/useFriends.ts`
  - `apps/desktop/src/App.tsx` & ErrorBoundary components
  - `apps/web/src/app/` error handling
  - Workspace version definitions (`package.json`, `apps/desktop/package.json`, `apps/web/package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`)
- **APIs**: Internal `supabaseService.friendships.subscribeToChanges` and `friendsStore.subscribe` contracts.
- **Dependencies**: No external dependency additions; leverages existing React and Supabase client libraries.
- **Breaking Changes**: None. Backwards-compatible fix and hardening.
