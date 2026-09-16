## ADDED Requirements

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
