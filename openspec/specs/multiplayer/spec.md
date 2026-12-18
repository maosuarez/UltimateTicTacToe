# Multiplayer & Network Transport Specification

## Purpose
Defines the real-time multiplayer architecture, room coordination, WebSocket transport protocol, and state synchronization mechanisms.

## Requirements

### Requirement: Pluggable Transport Abstraction
Multiplayer networking SHALL adhere to the `IGameTransport` interface, allowing interchangeable implementations (`LocalTransport` for local play, `WebSocketTransport` for online play). Online play SHALL use an MQTT broker over secure WebSocket as the relay, with one topic per room shared by desktop, web and mobile.

#### Scenario: Connecting to a match room
- **GIVEN** a room code
- **WHEN** `transport.connect(roomId)` is invoked
- **THEN** an MQTT-over-WebSocket connection to the relay broker is established and subscribed to the room's topic, emitting lifecycle events (`game_start`, `move`, `chat`, `game_end`).

### Requirement: State Synchronization & Integrity Verification
Every remote move payload SHALL include the move coordinates along with a SHA-256 state hash of the resulting board. If state hashes diverge between peers, the match initiates a state resynchronization request.

#### Scenario: Opponent disconnection and grace window
- **GIVEN** a player disconnects during an active online match
- **WHEN** connection drops
- **THEN** a 60-second reconnection timer is started.
- **AND** the active game clock is paused until reconnection or timeout forfeit occurs.

### Requirement: Unique Player Identity in Room Membership
Each client SHALL generate a unique player id when creating or joining a room, distinct from its display name, and SHALL include that id in every room-membership and readiness message it sends (`host_joined`, `player_joined`, `ready`). All room-membership state — the roster list, self-identification ("which entry is me"), and per-player readiness — SHALL be looked up and updated by this unique id, never by display name.

#### Scenario: Two players share the same display name
- **GIVEN** two players both join a room using the same display name (e.g. the default "Player")
- **WHEN** one of them marks themselves ready
- **THEN** only that player's roster entry transitions to ready, and the other player's entry remains unchanged.

#### Scenario: Self-identification with a duplicate name
- **GIVEN** a room where two players share a display name
- **WHEN** a client determines which roster entry represents itself
- **THEN** it resolves to its own unique player id's entry, not the first entry matching its display name.

#### Scenario: Roster rendering with duplicate names
- **GIVEN** a room roster containing two players with the same display name
- **WHEN** the roster is rendered
- **THEN** each player's entry is distinguished by its unique player id (not its name) wherever a stable per-player key is required.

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

### Requirement: Mobile Participation in Server-Authoritative Matches
Mobile clients SHALL take part in the same server-authoritative online match flow as desktop and web: the authoritative clock, move sequencing, resignation, timeout claims and abandonment forfeits, using the same message and RPC contracts.

#### Scenario: Mobile player resigns
- **WHEN** a mobile player confirms resignation in a server-authoritative match
- **THEN** the server records the defeat and the opponent receives the resignation outcome.

#### Scenario: Mobile opponent disconnects
- **WHEN** a mobile opponent stays absent for 30 seconds during an authoritative match
- **THEN** the remaining player claims an abandonment forfeit and the match ends with that reason.

#### Scenario: Match against a guest
- **WHEN** either player has no account
- **THEN** the match is peer-relay only, resignation resolves locally and no server record is created.

### Requirement: Public Room Discovery and Time Control
Hosts SHALL choose a time control and MAY publish a room publicly; clients SHALL list waiting public rooms live and join one with a single action.

#### Scenario: Joining a public room
- **WHEN** a player taps a waiting public room
- **THEN** they join it and the room leaves the waiting list once the match starts.

### Requirement: Match Result with Termination Reason
When an online match ends, each client SHALL show the winner and the reason (normal win, draw, resignation, timeout or abandonment).

#### Scenario: Timeout loss
- **WHEN** a player's clock reaches zero and the server confirms it
- **THEN** both clients show the opponent as winner with reason timeout.
