## ADDED Requirements

### Requirement: Drawn First Player
The host SHALL draw which player is X, and so moves first, once per rival when the rival joins, and both lobbies SHALL show the sides before the match starts. Each device SHALL keep how many online matches its player opened minus how many they answered; the draw SHALL be even when both players have the same total and SHALL favour the one who has opened less. A rematch SHALL swap the sides instead of drawing them.

#### Scenario: New match
- **GIVEN** two players with the same total
- **WHEN** one joins the room of the other
- **THEN** each has the same chance of being X, and both lobbies show the same sides

#### Scenario: Host who has opened more often
- **GIVEN** a host who opened three matches more than they answered, and a rival in the opposite case
- **WHEN** the rival joins
- **THEN** the rival is X

#### Scenario: Reconnecting rival
- **WHEN** the same rival joins the room again before the match starts
- **THEN** the sides do not change

#### Scenario: Older version
- **GIVEN** a host or a rival whose version does not draw the sides
- **WHEN** the match starts
- **THEN** the host is X and the match is playable

#### Scenario: Move made while the match is being created
- **GIVEN** a match between two accounts that the server is still creating
- **WHEN** X moves
- **THEN** the move is stored as soon as the match exists, and the server follows the rest
