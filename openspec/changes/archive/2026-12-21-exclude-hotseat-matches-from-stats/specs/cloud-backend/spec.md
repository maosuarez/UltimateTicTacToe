# Spec Delta

## MODIFIED Requirements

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
