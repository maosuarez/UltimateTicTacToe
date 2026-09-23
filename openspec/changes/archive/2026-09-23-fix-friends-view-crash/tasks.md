## 1. Idempotent Realtime Channel Management

- [x] 1.1 Update `apps/desktop/src/services/supabase.service.ts` to idempotently manage `friendships` Realtime channels, preventing duplicate listener registration on already-subscribed channels, and verify with unit tests.
- [x] 1.2 Update `apps/web/src/services/supabase.service.ts` with matching idempotent channel handling, maintaining web/desktop service parity.

## 2. Subscription Reference Counting in Friends Stores

- [x] 2.1 Implement reference counting (`subscribersCount`) in `apps/desktop/src/stores/friends.store.ts` so multiple callers of `subscribe()` share a single underlying channel and only tear down on zero subscribers, verified via store unit tests.
- [x] 2.2 Implement reference counting in `apps/web/src/stores/friends.store.ts` ensuring identical multi-consumer safety on the web platform.
- [x] 2.3 Verify `useFriends` hook lifecycle cleanup across both apps to ensure clean unmounting without leaking listeners or dangling states.

## 3. React Error Boundary Protection

- [x] 3.1 Create reusable `ErrorBoundary` component in `apps/desktop/src/components/ui/ErrorBoundary.tsx` featuring dark-first theme styling, error logging, and retry/home fallback actions.
- [x] 3.2 Wrap top-level application root and dynamic view switching in `apps/desktop/src/App.tsx` with `ErrorBoundary`, ensuring an isolated view crash does not turn the entire screen blank.
- [x] 3.3 Ensure error boundary protection for route rendering in `apps/web`.

## 4. Verification and Regression Testing

- [x] 4.1 Create regression test simulating concurrent mounts of `App.tsx` navigation and `FriendsPage.tsx` (`useFriends()`) to verify no blank screen or `postgres_changes` error occurs.
- [x] 4.2 Run workspace test suites (`pnpm test`) and type check (`pnpm tsc --noEmit`) to verify clean build without regressions.

## 5. Version Bump to v0.5.0 and Release Prep

- [x] 5.1 Bump version to `0.5.0` in root `package.json`, `apps/desktop/package.json`, `apps/web/package.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml`.
- [x] 5.2 Validate `cargo check` and package configurations for version consistency.
