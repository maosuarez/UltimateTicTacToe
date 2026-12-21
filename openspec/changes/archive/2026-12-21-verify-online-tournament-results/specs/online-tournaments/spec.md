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

### Requirement: Verification When the Opponent Is Absent
A participant's absence SHALL NOT change the result of a game. When the participant who must verify a reported game stays absent past the tournament's absence timeout, the host's device SHALL be allowed to verify it. If the host reported that game, another connected participant SHALL be allowed to verify it instead. No account SHALL verify a game it reported. If nobody can verify it, the reported result SHALL count in the standings as `unverified`, with a badge, and MAY still be verified later.

#### Scenario: Host verifies for an absent opponent
- **GIVEN** an absence timeout of 5 minutes and a game reported by user 1 that user 2 must verify
- **WHEN** user 2 has been absent for more than 5 minutes and the host's device replays the game with a matching hash
- **THEN** the game is marked `verified` and the result the agents played counts, even if user 2's agent won

#### Scenario: Host ran the absent participant's game
- **GIVEN** the host took over a pending game of absent user 1 against user 2
- **WHEN** user 2's device replays it with a matching hash
- **THEN** the game is marked `verified`, and user 1 does not lose any game for being absent

#### Scenario: Nobody else can verify
- **GIVEN** a game reported by the host whose opponent is absent, with no other participant connected
- **WHEN** the absence timeout ends
- **THEN** the reported result counts in the standings with an "unverified" badge

#### Scenario: Reporter tries to verify their own game
- **GIVEN** a game reported by user 1
- **WHEN** user 1 submits a verification for it
- **THEN** the backend rejects it
