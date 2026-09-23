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

### Requirement: Automated Match Statistics & Rating Synchronization
The PostgreSQL database SHALL execute an authoritative trigger upon insertion of rows into `public.matches` to atomically aggregate and synchronize cumulative statistics for registered players into `public.user_stats` and update player rating in `public.profiles`. The synchronization SHALL update total matches, wins, losses, draws, current win streak, best win streak, total moves, average move time, and last match timestamp. Rating progression SHALL strictly apply to competitive online matches (`mode = 'online'`) or matches with server-authoritative rating changes. Local hot-seat matches (`mode = 'local'`) SHALL NOT modify player ratings.

#### Scenario: Match insert increments player statistics
- **GIVEN** an authenticated user with recorded statistics of 0 wins and 0 losses
- **WHEN** a completed online match row with `result = 'x_wins'` and the user as `player_x_id` is inserted into `public.matches`
- **THEN** the database trigger increments `total_matches` to 1, `wins` to 1, `win_streak` to 1, `best_win_streak` to 1, updates `last_match_at` to the match completion timestamp, and adjusts the player's rating.

#### Scenario: Local match does not alter player rating
- **GIVEN** an authenticated user with a rating of 1200
- **WHEN** a completed local hot-seat match row (`mode = 'local'`) is inserted into `public.matches`
- **THEN** `user_stats.total_matches` is updated, but `profiles.rating` remains exactly 1200 with zero rating delta.

#### Scenario: Loss resets current streak while preserving best streak
- **GIVEN** an authenticated user with a current `win_streak` of 3 and `best_win_streak` of 3
- **WHEN** a match row where the user lost is inserted into `public.matches`
- **THEN** `win_streak` is reset to 0, `losses` is incremented by 1, and `best_win_streak` remains 3.

#### Scenario: Backfill of historical matches
- **GIVEN** existing match rows previously inserted into `public.matches` prior to trigger deployment
- **WHEN** the historical backfill migration routine executes
- **THEN** `public.user_stats` and `public.profiles.rating` are recalculated to reflect all past matches for each user account without rating inflation from local matches.

### Requirement: Match Record Insertion Authorization
The `public.matches` table SHALL enforce Row Level Security requiring that any row inserted by an authenticated user has `auth.uid() = player_x_id OR auth.uid() = player_o_id`, prohibiting authenticated users from forging match results on behalf of other players. Client inserts of online matches between two registered players SHALL also be rejected; such matches are archived exclusively by the server-side match completion routine.

#### Scenario: Authorized participant inserts match record
- **GIVEN** an authenticated user with user ID `u1`
- **WHEN** user `u1` inserts a match row with `player_x_id = 'u1'`
- **THEN** the database RLS policy accepts the insert.

#### Scenario: Non-participant attempts to insert match record
- **GIVEN** an authenticated user with user ID `u1`
- **WHEN** user `u1` attempts to insert a match row where `player_x_id = 'u2'` and `player_o_id = 'u3'`
- **THEN** the database RLS policy rejects the insert with an authorization violation.

#### Scenario: Client attempts to insert a two-account online match
- **GIVEN** authenticated users `u1` and `u2`
- **WHEN** user `u1` inserts a row with `mode = 'online'`, `player_x_id = 'u1'` and `player_o_id = 'u2'`
- **THEN** the database RLS policy rejects the insert, so no client-inserted row can change either player's rating.

### Requirement: Resilient Global Leaderboard Serialization
The client service layer across desktop, web, and mobile SHALL consume `getGlobalRanking` without crashing when relational joins for `user_stats` return an array, a single object, or null. Missing or empty statistics records SHALL default to zeroed counters without interrupting the ranking list rendering.

#### Scenario: Global ranking query with array-wrapped join
- **GIVEN** an active database where PostgREST returns `user_stats` as an array of records `[ { wins: 3, ... } ]`
- **WHEN** `getGlobalRanking` is invoked by the client
- **THEN** the service extracts the first record from the array and returns valid `RankingEntry` objects with correct wins and rating data.

#### Scenario: Global ranking query with missing user_stats
- **GIVEN** a newly created profile with no corresponding `user_stats` row
- **WHEN** `getGlobalRanking` is invoked
- **THEN** the service returns a `RankingEntry` with zeroed default statistics rather than throwing an unhandled exception or returning an empty list.

### Requirement: Client Post-Match Store Invalidation
Clients on desktop and web SHALL invalidate and re-fetch the current user's profile, recent matches, and global ranking in the central user store upon successful persistence of any completed match.

#### Scenario: Local or AI match completion updates user store
- **GIVEN** an in-progress game session where the user defeats an opponent
- **WHEN** the completed match is persisted to Supabase via `useSaveCompletedMatch` or web play handler
- **THEN** `fetchProfile`, `fetchRecentMatches`, and `fetchGlobalRanking` are invoked, updating the dashboard state with new win totals, rating, and recent match entry.

### Requirement: Username Metadata Extraction and Registration Validation
The user registration process SHALL validate that the chosen username is unique before submission and the database trigger on `auth.users` SHALL populate `public.profiles.username` and `display_name` using `raw_user_meta_data->>'username'` if provided, falling back to the email prefix only if metadata is empty.

#### Scenario: Registration with custom username
- **GIVEN** a user registering with email `maosuarezbarrer@gmail.com` and username `maosuarez`
- **WHEN** registration completes and the `handle_new_user` trigger executes
- **THEN** the profile is created with `username = 'maosuarez'` and `display_name = 'maosuarez'`.

#### Scenario: Duplicate username rejection during registration
- **GIVEN** an existing registered profile with username `maosuarez`
- **WHEN** a new user attempts to sign up with username `maosuarez`
- **THEN** the registration form warns that the username is unavailable and prevents submission.

### Requirement: Username or Email Authentication
The system SHALL allow users to sign in using either their registered email address or their unique profile username across desktop and web clients, verifying credentials prior to email resolution to protect user privacy.

#### Scenario: Sign in with valid username and password
- **GIVEN** a user account with username `maosuarez` and associated email `maosuarezbarrer@gmail.com`
- **WHEN** the user inputs `maosuarez` and their valid password
- **THEN** the system resolves the email via `get_email_for_credentials` and authenticates successfully.

#### Scenario: Unauthorized email lookup is denied
- **GIVEN** a registered username `maosuarez`
- **WHEN** an unauthenticated client queries `get_email_for_credentials` with an incorrect password or no password
- **THEN** the function returns `NULL`, withholding the user's email address.

#### Scenario: Repeated failed username sign-ins are throttled
- **GIVEN** five failed `get_email_for_credentials` attempts for username `maosuarez` within 15 minutes
- **WHEN** a further attempt is made within that window, even with the correct password
- **THEN** the function returns `NULL` without verifying the password until the window has passed.

### Requirement: Account Settings Username Modification
The Account section in Settings on desktop and web SHALL display the user's current username and allow editing it with uniqueness validation, keeping the visible display name and username strictly identical.

#### Scenario: Modifying username to an available handle
- **GIVEN** an authenticated user in Account Settings
- **WHEN** the user edits their username to a valid, unused handle and saves
- **THEN** `public.profiles.username` and `public.profiles.display_name` are updated in lockstep in Supabase, and the user store immediately reflects the new handle across all visible name presentations without discrepancy.

#### Scenario: Modifying username to an already taken handle
- **GIVEN** an authenticated user attempting to change their username
- **WHEN** the chosen handle is already registered by another user
- **THEN** the system rejects the modification and displays an informative error message without altering the current profile or display name.

### Requirement: Realtime Replication for Rooms and Social Graph
The PostgreSQL database SHALL publish change events for `public.rooms` and `public.friendships` in the `supabase_realtime` publication with `REPLICA IDENTITY FULL`, ensuring instant event delivery to connected clients over websockets.

#### Scenario: Realtime room creation
- **GIVEN** a client viewing the Join Game screen with an active waiting rooms subscription
- **WHEN** another player creates a public room
- **THEN** an INSERT event is broadcast via Supabase Realtime and the room appears in the client's list without manual refresh.

#### Scenario: Realtime room closure or deletion
- **GIVEN** a waiting room listed on the Join Game screen
- **WHEN** the host leaves or a second player joins changing the status from 'waiting'
- **THEN** an UPDATE or DELETE event is broadcast and the room is removed from the waiting list in realtime.

#### Scenario: Realtime friend request delivery
- **GIVEN** an authenticated user on the Friends screen
- **WHEN** another user sends them a friend request
- **THEN** the incoming request is received via realtime subscription and added to the pending requests list without page reload.

### Requirement: Case-Insensitive Friend Resolution
The friend request service SHALL resolve recipient usernames in a case-insensitive manner with whitespace trimming (`ilike`).

#### Scenario: Sending request with mixed-case username
- **GIVEN** a recipient user registered with username `maosuarez`
- **WHEN** another user sends a friend request to `MaoSuarez`
- **THEN** the system resolves the recipient profile and creates the pending friendship record successfully.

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

### Requirement: Strict Username and Display Name Invariant
The database schema, triggers, and client services SHALL enforce that a user's `display_name` is always identical to their `username`. Database trigger logic on `public.profiles` SHALL guarantee that whenever a row is inserted or updated with a new username, `display_name` is synchronously set to match `username`.

#### Scenario: Profile insertion synchronization
- **GIVEN** a new user registering or entering as guest with handle `guest_1234`
- **WHEN** the user profile record is created
- **THEN** both `username` and `display_name` are initialized with the identical handle `guest_1234`.

#### Scenario: Database trigger enforces equality on username change
- **GIVEN** an existing user profile with handle `old_handle`
- **WHEN** `username` is updated to `new_handle`
- **THEN** the database trigger ensures `display_name` is set to `new_handle` automatically.
