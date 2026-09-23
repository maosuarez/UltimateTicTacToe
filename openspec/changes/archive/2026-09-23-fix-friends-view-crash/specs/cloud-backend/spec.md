## ADDED Requirements

### Requirement: Idempotent and Reference-Counted Realtime Subscriptions
The Supabase client service and associated domain stores SHALL manage Realtime channel lifecycles idempotently using reference counting. When multiple UI components or consumers mount and subscribe to the same domain topic (such as user friendships or match updates), the service SHALL NOT attempt to re-register `postgres_changes` event listeners or re-execute `.subscribe()` on an already-subscribed active channel. Channel teardown SHALL only occur when the active subscriber count drops to zero.

#### Scenario: Concurrent mounting of friendship consumers
- **GIVEN** an authenticated user whose background layout navigation already holds an active friendship Realtime channel
- **WHEN** the user navigates to the Friends page causing a second consumer component to invoke subscription
- **THEN** the store increments the subscriber reference count and reuses the existing active channel without throwing an error.

#### Scenario: Unmounting an isolated consumer with remaining active listeners
- **GIVEN** two active consumers registered to the user's friendship Realtime updates
- **WHEN** one consumer component unmounts and invokes unsubscription
- **THEN** the store decrements the subscriber reference count while keeping the underlying Realtime channel connected for the remaining consumer.

#### Scenario: Last subscriber unmounts
- **GIVEN** exactly one active consumer registered to the user's friendship Realtime updates
- **WHEN** that consumer unmounts and invokes unsubscription
- **THEN** the store decrements the subscriber count to zero and safely tears down the underlying Realtime channel.
