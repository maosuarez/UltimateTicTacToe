## ADDED Requirements

### Requirement: Server-Authoritative Game Clock
Match clocks in online multiplayer SHALL be calculated and verified against authoritative server timestamps. The active player's remaining time bank SHALL be deducted based on the exact elapsed server time between the turn start timestamp and the move reception timestamp. Client-side clock intervals are strictly presentational; client pausing, background tab throttling, or local clock manipulation SHALL NOT affect the authoritative time bank.

#### Scenario: Client tab backgrounded or throttled
- **GIVEN** an active online match where Player 'X' has 180 seconds remaining
- **WHEN** Player 'X' backgrounds or minimizes their browser tab for 20 seconds before submitting a move
- **THEN** the server computes the elapsed time from server timestamps and records Player 'X' remaining time as 160 seconds, rejecting any client-claimed duration.

#### Scenario: Clock flag fall / timeout defeat
- **GIVEN** an active online match where the active player's remaining server time reaches 0 seconds
- **WHEN** the server clock expires or a move is received after the deadline
- **THEN** the match outcome SHALL immediately transition to timeout defeat for the active player, awarding victory to the opponent.

### Requirement: Atomic Move Transmission and Sequencing
Every online move payload SHALL include an authoritative match ID, monotonically increasing `moveNumber`, client player ID, and move coordinates `(sb, cell)`. The backend SHALL process moves atomically, rejecting any out-of-order, duplicate, or stale move submissions.

#### Scenario: Network packet duplication or race condition
- **GIVEN** an online match at move number 7 with Player 'X' to move
- **WHEN** two identical move packets for move number 7 arrive due to network retry or rapid double-clicking
- **THEN** the first valid packet is committed atomically to the match state and the duplicate packet is safely ignored with no state corruption.

### Requirement: Synchronized Resignation Protocol
A player in an active match SHALL be able to explicitly resign at any point during the game. Resignation SHALL immediately update the authoritative match status to `resigned`, designate the conceding player as defeated and the opponent as winner, and broadcast a `player_resigned` event to all connected room participants.

#### Scenario: Player resigns mid-match
- **GIVEN** an active online match between Player 'X' and Player 'O'
- **WHEN** Player 'O' clicks resign and confirms surrender
- **THEN** the server marks the match as finished with winner `'X'`, records the termination reason as `'resignation'`, and pushes the updated match outcome to both clients.

### Requirement: Cross-Device Session Reconnection & Match Resume
When an authenticated player connects, refreshes the client, or signs in from another device while having an unfinished online match, the application SHALL query for active match sessions, restore the live board state, reconstruct move history, sync the authoritative clock bank, and reconnect the transport to the match room.

#### Scenario: Player refreshes browser tab mid-game
- **GIVEN** an active online game in progress
- **WHEN** the player refreshes the page or navigates away and returns to `/play`
- **THEN** the active match session is detected, the board state and clock are reconstructed without starting a new empty game, and the player resumes play seamlessly.

#### Scenario: Player switches to another device under the same account
- **GIVEN** an ongoing ranked online match played by an authenticated user on Desktop
- **WHEN** the same user opens the Web app and navigates to the game screen
- **THEN** the system prompts or auto-attaches to the active match, transferring active gameplay to the new device session.
