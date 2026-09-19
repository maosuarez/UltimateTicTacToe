## ADDED Requirements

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
