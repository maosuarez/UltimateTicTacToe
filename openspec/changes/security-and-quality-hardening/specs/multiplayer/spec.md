## MODIFIED Requirements

### Requirement: Pluggable Transport Abstraction
Online play SHALL use the `BrokerTransport` of `packages/game-core`, an MQTT broker over secure WebSocket as the relay, with one topic per room shared by desktop, web and mobile. Local play SHALL NOT use the network.

#### Scenario: Connecting to a match room
- **GIVEN** a room code
- **WHEN** a client creates or joins the room
- **THEN** an MQTT-over-WebSocket connection to the relay broker is established and subscribed to the room's topic, delivering the messages of the room (`game_start`, `move`, `chat`, terminations).

### Requirement: State Synchronization & Integrity Verification
Every remote move payload SHALL include the move coordinates along with a SHA-256 state hash of the resulting board. If state hashes diverge between peers, the match initiates a state resynchronization request.

#### Scenario: Opponent disconnection and grace window
- **GIVEN** a player disconnects during an active online match
- **WHEN** the rival has been away for 30 seconds
- **THEN** the remaining client claims the abandonment, and asks again every 10 seconds while the server still sees the rival
- **AND** the clocks keep running meanwhile.

### Requirement: Atomic Move Transmission and Sequencing
Every online move payload SHALL include an authoritative match ID, monotonically increasing `moveNumber`, client player ID, and move coordinates `(sb, cell)`. The backend SHALL process moves atomically, rejecting any out-of-order, duplicate, or stale move submissions, and any move outside the forced sub-board or in a decided one.

#### Scenario: Network packet duplication or race condition
- **GIVEN** an online match at move number 7 with Player 'X' to move
- **WHEN** two identical move packets for move number 7 arrive due to network retry or rapid double-clicking
- **THEN** the first valid packet is committed atomically to the match state and the duplicate packet is safely ignored with no state corruption.

#### Scenario: Move outside the forced board
- **GIVEN** the last move points to an undecided sub-board
- **WHEN** a client submits a move in another sub-board
- **THEN** the server rejects it with `INVALID_TURN`

#### Scenario: Answer ahead of the server
- **GIVEN** a move that reached the rival before the server stored it
- **WHEN** the rival answers at once
- **THEN** the client numbers its move by the board, waits for the news that the server has the previous one, and sends it again if it was not accepted, for up to a minute
- **AND** the server ends up with every move, in order

## ADDED Requirements

### Requirement: Verified Abandonment
Clients SHALL tell the server every 10 seconds that they are at the match. The server SHALL grant an abandonment only when the rival has been silent for more than 25 seconds or, for an older client that never reports, when the rival has owed a move for more than 30 seconds.

#### Scenario: Claim against a present rival
- **GIVEN** a rival whose client reported 5 seconds ago
- **WHEN** a player claims abandonment
- **THEN** the server rejects it with `OPPONENT_PRESENT` and the match goes on

#### Scenario: Forged resignation
- **GIVEN** an online match
- **WHEN** a peer sends a resignation that makes that same peer the winner
- **THEN** the client ignores it

### Requirement: Matches Count Once Both Have Played
The server SHALL NOT store, count or rate a match that ends before both players have moved, and SHALL release a match whose rival never appeared after two minutes.

#### Scenario: Rival who never came
- **GIVEN** a match started against somebody who never opened it
- **WHEN** its clock runs out
- **THEN** no history, statistics or rating of either player changes
