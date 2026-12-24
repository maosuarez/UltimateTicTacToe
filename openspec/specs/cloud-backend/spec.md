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
The PostgreSQL database SHALL execute an authoritative trigger upon insertion of rows into `public.matches` to atomically aggregate and synchronize cumulative statistics for registered players into `public.user_stats` and update player rating in `public.profiles`. The synchronization SHALL update total matches, wins, losses, draws, current win streak, best win streak, total moves, average move time, and last match timestamp. Rating progression SHALL strictly apply to competitive online matches (`mode = 'online'`) or matches with server-authoritative rating changes. Local hot-seat matches (`mode = 'local'`) SHALL NOT modify player ratings or any value in `public.user_stats`, because one person plays both sides.

#### Scenario: Match insert increments player statistics
- **GIVEN** an authenticated user with recorded statistics of 0 wins and 0 losses
- **WHEN** a completed online match row with `result = 'x_wins'` and the user as `player_x_id` is inserted into `public.matches`
- **THEN** the database trigger increments `total_matches` to 1, `wins` to 1, `win_streak` to 1, `best_win_streak` to 1, updates `last_match_at` to the match completion timestamp, and adjusts the player's rating.

#### Scenario: Local match does not alter player rating
- **GIVEN** an authenticated user with a rating of 1200, 5 total matches, 3 wins and a win streak of 2
- **WHEN** a completed local hot-seat match row (`mode = 'local'`) is inserted into `public.matches`
- **THEN** the match is stored for history and replays, `profiles.rating` remains exactly 1200, and total matches, wins and win streak remain 5, 3 and 2.

#### Scenario: Loss resets current streak while preserving best streak
- **GIVEN** an authenticated user with a current `win_streak` of 3 and `best_win_streak` of 3
- **WHEN** a match row where the user lost is inserted into `public.matches`
- **THEN** `win_streak` is reset to 0, `losses` is incremented by 1, and `best_win_streak` remains 3.

#### Scenario: Backfill of historical matches
- **GIVEN** existing match rows previously inserted into `public.matches` prior to trigger deployment
- **WHEN** the historical backfill migration routine executes
- **THEN** `public.user_stats` and `public.profiles.rating` are recalculated to reflect all past matches for each user account excluding local hot-seat matches from both.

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
Clients on desktop and web SHALL invalidate and re-fetch the current user's profile, recent matches, and global ranking in the central user store upon successful persistence of any completed match, whether the client saved it or the server archived it. For a server-archived online match, both players' clients SHALL refresh only after the server has stored the result, and every visible rating, including the sidebar, SHALL update without a page reload.

#### Scenario: Local or AI match completion updates user store
- **GIVEN** an in-progress game session where the user defeats an opponent
- **WHEN** the completed match is persisted to Supabase via `useSaveCompletedMatch` or web play handler
- **THEN** `fetchProfile`, `fetchRecentMatches`, and `fetchGlobalRanking` are invoked, updating the dashboard state with new win totals, rating, and recent match entry.

#### Scenario: Online match ends for both players
- **GIVEN** two signed-in players finishing an authoritative online match, each with a visible rating in the sidebar
- **WHEN** the server stores the result
- **THEN** both clients show the new rating in the sidebar and on Home without a reload

#### Scenario: Winning move arrives before the server has stored it
- **GIVEN** a player whose client receives the opponent's winning move over the relay before the server has archived the match
- **WHEN** the client refreshes the profile
- **THEN** it waits for the stored match, and does not leave the old rating on screen

### Requirement: Username Metadata Extraction and Registration Validation
The user registration process SHALL validate that the chosen username is unique before submission and the database trigger on `auth.users` SHALL populate `public.profiles.username` and `display_name` using `raw_user_meta_data->>'username'` if provided, then OAuth provider metadata (`user_name`, `preferred_username`, `name`) when present, falling back to the email prefix only if metadata is empty. For OAuth users the trigger SHALL also populate `public.profiles.avatar_url` from the provider `avatar_url` when present, and a collision on `profiles.username` SHALL be resolved with a suffix instead of failing the registration.

#### Scenario: Registration with custom username
- **GIVEN** a user registering with email `maosuarezbarrer@gmail.com` and username `maosuarez`
- **WHEN** registration completes and the `handle_new_user` trigger executes
- **THEN** the profile is created with `username = 'maosuarez'` and `display_name = 'maosuarez'`.

#### Scenario: Duplicate username rejection during registration
- **GIVEN** an existing registered profile with username `maosuarez`
- **WHEN** a new user attempts to sign up with username `maosuarez`
- **THEN** the registration form warns that the username is unavailable and prevents submission.

#### Scenario: OAuth registration uses provider metadata
- **GIVEN** a first-time GitHub sign-in whose metadata has `user_name = 'octocat'` and an `avatar_url`
- **WHEN** the `handle_new_user` trigger executes
- **THEN** the profile is created with `username = 'octocat'`, `display_name = 'octocat'`, and `avatar_url` set to the provider avatar.

#### Scenario: OAuth handle collides with an existing username
- **GIVEN** an existing profile with username `octocat`
- **WHEN** a new OAuth user with provider handle `octocat` is created
- **THEN** the trigger inserts the profile with a suffixed unique username and the sign-in succeeds.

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

### Requirement: Sent and Received Friend Requests
Every client SHALL list the pending friend requests the user received apart from those they sent. A sent request SHALL be shown as pending and SHALL be cancelable until it is answered. A player with a pending request in either direction SHALL NOT be suggested.

#### Scenario: Adding a suggested player
- **GIVEN** a player listed as a suggestion
- **WHEN** the user adds them
- **THEN** the player leaves the suggestions and appears among the sent requests as pending

#### Scenario: Canceling a sent request
- **GIVEN** a pending request the user sent
- **WHEN** they cancel it
- **THEN** it leaves the list, and a request accepted in the meantime stays as a friendship

#### Scenario: Request that already existed
- **GIVEN** a list loaded before the request was sent from another device
- **WHEN** the user adds the same player again
- **THEN** the failure is explained and the lists are refreshed to show the pending request

#### Scenario: Both players ask
- **GIVEN** a pending request received from a player
- **WHEN** the user adds that same player
- **THEN** the received request is accepted and no second request is created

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

### Requirement: Friend Presence
The system SHALL share whether a signed-in user is online, away or offline with their accepted friends in real time. A user SHALL be online while at least one of their sessions is active, and away when every session has been hidden for 5 minutes.

#### Scenario: Friend comes online
- **GIVEN** two accepted friends, one of them offline
- **WHEN** the offline friend opens the application
- **THEN** the other sees them online within 5 seconds

#### Scenario: Last session closes
- **GIVEN** a user with two open sessions
- **WHEN** they close one and then the other
- **THEN** friends see them online after the first and offline within 60 seconds of the second

### Requirement: Presence Privacy
Only the user and their accepted friends SHALL be able to read the user's presence, and only the user SHALL be able to publish it.

#### Scenario: Stranger tries to read presence
- **GIVEN** a signed-in user who is not an accepted friend
- **WHEN** they subscribe to another user's presence
- **THEN** access is denied

#### Scenario: Friendship ends
- **GIVEN** two friends who can see each other's presence
- **WHEN** either removes the friendship
- **THEN** neither can subscribe to the other's presence again

### Requirement: Elo Rating Calculation
The database SHALL calculate rating changes for rated online matches with the Elo formula: expected score `1 / (1 + 10^((opponent − own) / 400))`, K = 32, and a score of 1 for a win, 0.5 for a draw and 0 for a loss. It SHALL use both ratings as they are when the match ends, round to the nearest integer, and give the opponent the exact opposite change. A rating SHALL NOT fall below 100.

#### Scenario: Equal ratings
- **GIVEN** two players rated 1000
- **WHEN** one of them wins a rated match
- **THEN** the winner gets +16 and the loser −16

#### Scenario: Lower-rated player wins
- **GIVEN** Player X rated 1000 and Player O rated 1200
- **WHEN** Player X wins a rated match
- **THEN** Player X gets +24 and Player O −24

#### Scenario: Higher-rated player wins
- **GIVEN** Player X rated 1200 and Player O rated 1000
- **WHEN** Player X wins a rated match
- **THEN** Player X gets +8 and Player O −8

#### Scenario: Draw between different ratings
- **GIVEN** Player X rated 1000 and Player O rated 1200
- **WHEN** a rated match ends in a draw
- **THEN** Player X gets +8 and Player O −8

#### Scenario: Rating floor
- **GIVEN** a player rated 105 who would lose 16 points
- **WHEN** the match ends
- **THEN** their rating becomes 100 and the stored change is −5, while the opponent keeps their full gain

### Requirement: Server-Only Rating Changes
The database SHALL ignore any rating change supplied by a client, and SHALL store in the match the change it really applied to each player. Two matches that end at the same time SHALL NOT overwrite each other's rating changes.

#### Scenario: Client supplies a change
- **GIVEN** a match row that arrives with a rating change of +500
- **WHEN** it is inserted
- **THEN** the stored and applied change is the calculated one, or zero if the match is unrated

#### Scenario: Simultaneous finishes
- **GIVEN** one player whose two matches end at the same moment
- **WHEN** both are stored
- **THEN** the final rating includes both changes

### Requirement: Casual Matches Leave Ratings Unchanged
The server SHALL store whether each online match is rated when it starts, and SHALL use that stored value when the match ends, however it ends. A casual match SHALL be saved in the history and statistics of both players with a rating change of zero.

#### Scenario: Casual match ends
- **GIVEN** a casual private match between players rated 1000 and 1200
- **WHEN** one of them wins, resigns, times out or abandons
- **THEN** both ratings stay the same, the match is stored with zero changes, and wins and losses are updated

#### Scenario: Resumed casual match
- **GIVEN** a casual match in progress
- **WHEN** a player reloads and resumes it
- **THEN** it is still shown as casual and ends without rating changes

### Requirement: Friend Challenges
The system SHALL let a signed-in player challenge an accepted friend to a match, and only them. A challenge SHALL last 60 seconds and be answered once, by the friend. A player SHALL have at most one open challenge: a new one cancels the previous one. After a decline, the same friend SHALL NOT be challenged again for 60 seconds. Clients SHALL write challenges only through the server's functions, and only the two players SHALL be able to read one.

#### Scenario: Stranger
- **GIVEN** two players who are not accepted friends
- **WHEN** one of them challenges the other
- **THEN** the server refuses it

#### Scenario: Room code before accepting
- **GIVEN** a pending challenge
- **WHEN** the challenged friend reads it
- **THEN** they get who sent it and its time, but not the code of the room

#### Scenario: Late answer
- **GIVEN** a challenge sent more than 60 seconds ago
- **WHEN** the friend accepts it
- **THEN** the server refuses it

#### Scenario: Insisting after a decline
- **GIVEN** a friend who declined 30 seconds ago
- **WHEN** the same player challenges them again
- **THEN** the server refuses it and the player is told to wait

### Requirement: Ephemeral Guest Accounts
An anonymous (guest) account SHALL be temporary. It SHALL never appear in the ranking, never change any rating and never store matches of its own. It SHALL be deleted when the guest signs out, and at the latest 24 hours after its creation. A registered opponent SHALL keep their history of matches against a deleted guest.

#### Scenario: Guest signs out
- **GIVEN** a guest with no running online match
- **WHEN** they sign out
- **THEN** the anonymous user, profile and stats are deleted

#### Scenario: Guest never signs out
- **GIVEN** a guest account older than 24 hours
- **WHEN** the scheduled purge runs
- **THEN** the account is deleted

#### Scenario: Ranking
- **GIVEN** existing guest accounts
- **WHEN** the ranking is loaded
- **THEN** none of them is listed

#### Scenario: Guest links an account
- **GIVEN** a guest who links a provider identity
- **WHEN** the link succeeds
- **THEN** the account is permanent and eligible for the ranking

### Requirement: Account Deletion
A signed-in player SHALL be able to delete their account from the mobile app and from a public web page, after a confirmation. The server SHALL delete the account and its data at once, except matches against other registered players, which stay in those players' history without the deleted player's name or id. A deletion during a match in progress SHALL be refused without changing anything.

#### Scenario: Deleting an account
- **GIVEN** a signed-in player with friends, statistics and matches
- **WHEN** they confirm the deletion
- **THEN** the account and its data no longer exist, the session ends, and their opponents keep the shared matches against "Deleted player"

#### Scenario: Match in progress
- **GIVEN** a player with an online match in progress
- **WHEN** they confirm the deletion
- **THEN** nothing is deleted and the app says to finish the match first

### Requirement: Public Privacy Policy
The web application SHALL publish the privacy policy and the account deletion instructions at `/privacy` and `/delete-account`, readable without signing in, in English and Spanish.

#### Scenario: Visitor without an account
- **GIVEN** a visitor without a session
- **WHEN** they open `/privacy` or `/delete-account`
- **THEN** the page is shown instead of the sign-in form
