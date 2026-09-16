# Multiplayer & Network Transport Specification

## Purpose
Defines the real-time multiplayer architecture, room coordination, WebSocket transport protocol, and state synchronization mechanisms.

## Requirements

### Requirement: Pluggable Transport Abstraction
Multiplayer networking SHALL adhere to the `IGameTransport` interface, allowing interchangeable implementations (`LocalTransport` for local play, `WebSocketTransport` for online play).

#### Scenario: Connecting to a match room
- **GIVEN** a room code
- **WHEN** `transport.connect(roomId)` is invoked
- **THEN** a WebSocket connection to the relay service (e.g. Azure WebPubSub) is established, emitting lifecycle events (`game_start`, `move`, `chat`, `game_end`).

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
