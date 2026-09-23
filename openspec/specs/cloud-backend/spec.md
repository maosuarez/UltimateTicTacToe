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

### Requirement: Online Tournament Persistence and Community Model Discovery
The Supabase backend SHALL provide schema tables, RLS policies, and RPC functions for managing online tournament rooms, participant rosters, community model discovery, and distributed match result reporting.

#### Scenario: Discovering registered community AI models
- **GIVEN** an authenticated user looking for opponent models in tournament or lab views
- **WHEN** querying registered public AI models
- **THEN** the system returns models registered in `ai_models` with creator profile attribution, allowing users to select them as tournament opponents.

#### Scenario: Creating and joining online tournament rooms
- **GIVEN** an authenticated user
- **WHEN** invoking the `create_online_tournament` RPC or joining via `join_online_tournament`
- **THEN** the tournament record and participant entries are created with RLS enforcement and broadcast via Supabase Realtime to subscribers, strictly enforcing a unique constraint of at most one registered model per user per tournament.

#### Scenario: Ingesting match results into the tournament bus
- **GIVEN** a completed match between two participant models
- **WHEN** the evaluating client submits the match result via `report_tournament_match`
- **THEN** the server verifies participant model signatures, records the match outcome, and updates current tournament standings.

#### Scenario: Zero cloud game logic execution
- **GIVEN** an active online tournament in progress
- **WHEN** inspecting cloud backend activities and database functions
- **THEN** the backend executes zero move simulations, board evaluations, or AI decisions; all calculations are received strictly as completed reports from participant client nodes.

### Requirement: Series-Aware Tournament Persistence
The backend SHALL store, per online tournament, the games-per-pairing value (10 to 100) and the absence timeout in minutes (1 to 1440), both fixed at creation. Each recorded game SHALL be identified by its tournament, the X and O entries and its game index within the series, and a game SHALL be recorded at most once. Reports for a game index outside the series, or with an X/O assignment that does not match the alternation of the series, SHALL be rejected. The tournament SHALL complete, and its champion be chosen from the sum of all recorded games, once N·n·(n−1)/2 games are recorded. Local tournament result uploads SHALL be validated against series totals for the declared games-per-pairing.

#### Scenario: Recording a game of a series
- **GIVEN** an in-progress tournament with games-per-pairing 10 and entries A (entered first) and B
- **WHEN** A's owner reports game index 3 with A as X
- **THEN** the game is recorded once; a second identical report is an idempotent no-op, and a report of game index 3 with B as X is rejected as an invalid pairing.

#### Scenario: Completion after the last game of the last series
- **GIVEN** a 2-entry tournament with games-per-pairing 10 and 9 recorded games
- **WHEN** the 10th game is recorded
- **THEN** the tournament becomes completed and the champion is the entry with most wins over the 10 games, then most draws, then fewest losses, then earliest entry.

### Requirement: Host Takeover Authorization
The backend SHALL accept a game report from an account that does not own the game's X entry only if that account is the tournament host and the X entry's owner has been inactive for at least the tournament's absence timeout, measured from the tournament start or that owner's latest report, whichever is later. The report SHALL record the host as reporter. The backend SHALL NOT evaluate or simulate the game.

#### Scenario: Premature takeover rejected
- **GIVEN** an owner whose latest report was 2 minutes ago in a tournament with a 5-minute absence timeout
- **WHEN** the host reports one of that owner's games
- **THEN** the report is rejected as not authorized and nothing is recorded.

#### Scenario: Takeover of a game the host plays
- **GIVEN** an owner inactive for 6 minutes in a tournament with a 5-minute absence timeout
- **WHEN** the host reports a game in which the owner's entry is X and the host's entry is O
- **THEN** the report is accepted and recorded with the host as reporter.
