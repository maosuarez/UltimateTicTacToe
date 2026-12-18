# Spec Delta

## ADDED Requirements

### Requirement: Peer Verification of Reported Games
Every game result reported in an online tournament SHALL include its seed, budget semantics version and a hash of its move list. The device of the participant owning the other entry SHALL independently replay the game from the same inputs and submit its own hash. A game SHALL be `verified` when both hashes match, `disputed` when they differ, and `unverifiable` when a move was cut by the safety timeout. Disputed games SHALL NOT count in standings until resolved by the host.

#### Scenario: Honest game
- **GIVEN** a game reported by the X owner's device
- **WHEN** the O owner's device replays it and submits the same hash
- **THEN** the game is marked `verified` and counts in standings

#### Scenario: Tampered result
- **GIVEN** a modified client reports a win that its moves do not produce
- **WHEN** the opponent's device replays the game
- **THEN** the hashes differ, the game is `disputed` and excluded from standings
