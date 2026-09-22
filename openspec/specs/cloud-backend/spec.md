# Cloud Backend (Supabase) Specification

## Purpose
Defines the cloud persistence, user identity, social graph, match telemetry, achievements system, and security policies hosted on Supabase.

## Requirements

### Requirement: Encapsulated Supabase Service Access
All Supabase client interactions in the frontend SHALL pass through `src/services/supabase.service.ts`. Direct imports of `@supabase/supabase-js` from components, hooks, or stores are strictly prohibited.

#### Scenario: Authentication and Session State
- **GIVEN** a user logging in or registering
- **WHEN** `supabaseService.auth.signIn` or `signUp` is executed
- **THEN** an `AuthSession` is returned and mapped to `userStore`, triggering automatic profile and statistics retrieval.

### Requirement: Database Schema & Relational Integrity
The PostgreSQL database SHALL maintain structured tables with Row Level Security (RLS) enabled (`profiles`, `user_stats`, `matches`, `match_moves`, `rooms`, `achievements`, `user_achievements`, `friendships`).

#### Scenario: RLS Enforced Query
- **GIVEN** an authenticated user
- **WHEN** querying private match data or social friendships
- **THEN** Supabase RLS policies restrict row access strictly to the authenticated user's relations.

### Requirement: Event-Driven Achievements Bus
The achievements engine SHALL listen to game completion and stat update events via a typed event bus (`achievementEventBus`), evaluating condition rules against `userStats` and persisting unlocked achievements via `user_achievements`.

#### Scenario: Unlocking 'first_blood' or streak milestones
- **GIVEN** a user with 0 wins who completes their first win
- **WHEN** `processEvent` is evaluated
- **THEN** `first_blood` is unlocked in Supabase and pushed to `achievementStore.lastUnlocked` to render a congratulatory toast.

### Requirement: Active Match State Persistence & Atomic Transaction Processing
Supabase SHALL provide atomic transactional storage and RPC functions (`submit_online_move`, `resign_match`, `claim_timeout`) to enforce authoritative match state transitions. Each move transaction SHALL verify player authentication, validate turn order against the current board state, deduct server-measured elapsed time from the player's time bank, append the move to `match_moves`, and update the match header atomically.

#### Scenario: Atomic move submission and clock deduction
- **GIVEN** an in-progress match record with `time_remaining_x = 300`, `turn = 'X'`, and `turn_started_at = T0`
- **WHEN** `submit_online_move` is called by Player 'X' at timestamp $T0 + 5\text{s}$ with valid coordinates
- **THEN** `match_moves` receives the new move record, `time_remaining_x` is updated to $295\text{s}$, `turn` switches to `'O'`, and `turn_started_at` is reset to the current server timestamp in a single atomic transaction.

#### Scenario: Concurrent or invalid move rejection
- **GIVEN** an active match where Player 'O' attempts to submit a move while `turn = 'X'`
- **WHEN** `submit_online_move` executes
- **THEN** the transaction is rolled back, returning an `INVALID_TURN` error without modifying the board or clocks.

### Requirement: Active Match Discovery & Multi-Session Recovery
Supabase database queries and RPCs SHALL support real-time lookup of ongoing matches for any authenticated user (`get_active_match`). When an active match exists, the response SHALL contain the full reconstructed board state, active sub-board, move count, remaining time banks for both players, and server clock reference.

#### Scenario: Active match discovery on session restore
- **GIVEN** an authenticated user who is currently registered in an active online match
- **WHEN** the user opens the application on any authorized client
- **THEN** `get_active_match` returns the active match metadata and state, enabling instant game re-attachment.

#### Scenario: No active match present
- **GIVEN** an authenticated user with no active matches
- **WHEN** `get_active_match` executes
- **THEN** the query returns `null`, permitting standard matchmaking and lobby entry.
