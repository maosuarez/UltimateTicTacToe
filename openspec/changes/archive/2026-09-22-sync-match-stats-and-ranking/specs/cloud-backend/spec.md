## ADDED Requirements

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
The Account section in Settings on desktop and web SHALL display the user's current username and allow editing it with uniqueness validation.

#### Scenario: Modifying username to an available handle
- **GIVEN** an authenticated user in Account Settings
- **WHEN** the user edits their username to a valid, unused handle and saves
- **THEN** `public.profiles.username` is updated in Supabase and the user store updates the displayed username immediately.

#### Scenario: Modifying username to an already taken handle
- **GIVEN** an authenticated user attempting to change their username
- **WHEN** the chosen handle is already registered by another user
- **THEN** the system rejects the modification and displays an informative error message without altering the current profile.
