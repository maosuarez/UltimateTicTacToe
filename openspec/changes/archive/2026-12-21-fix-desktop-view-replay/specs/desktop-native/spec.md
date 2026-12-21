# Spec Delta

## ADDED Requirements

### Requirement: Replay Entry Points
Every replay action on desktop SHALL open the match it belongs to. The result window SHALL open the game that has just finished from the moves in memory, without needing an account or a connection.

#### Scenario: Replay from the result window
- **GIVEN** a guest who has just finished a local game
- **WHEN** they press View Replay
- **THEN** the replay shows that game with all its moves

#### Scenario: Replay from Home
- **GIVEN** a recent match listed on Home
- **WHEN** the player presses its replay button
- **THEN** the replay of that match opens
