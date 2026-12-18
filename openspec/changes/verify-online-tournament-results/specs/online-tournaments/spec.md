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

### Requirement: Forfeit by Absence During Verification
When the player who must verify a reported game stays absent for the tournament's absence timeout, counted from the later of the game report and their latest activity, the backend SHALL mark the game `forfeited` and award the win to the connected opponent, whatever result was reported. Submitting a verification SHALL count as activity. If both players are absent, the game SHALL award no points. A recorded forfeit SHALL be final.

#### Scenario: Opponent does not return
- **GIVEN** an absence timeout of 5 minutes and a game reported by connected user 1 that user 2 must verify
- **WHEN** 5 minutes pass with no activity from user 2
- **THEN** the game is marked `forfeited`, user 1 receives the points for a win, and the standings show a forfeit badge

#### Scenario: Opponent returns in time
- **GIVEN** the same game 3 minutes after it was reported
- **WHEN** user 2 reconnects and submits a matching hash
- **THEN** the game is marked `verified` and the reported result counts

#### Scenario: Both players are absent
- **GIVEN** an unverified game whose two players have both been absent for longer than the timeout
- **WHEN** the standings are computed
- **THEN** neither player receives points for that game
