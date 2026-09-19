## ADDED Requirements

### Requirement: Match Termination by Timeout and Resignation
The deterministic game engine and state evaluator SHALL recognize and model termination by timeout (flag fall) and player resignation as distinct terminal match states. Once a match is marked terminated via resignation or timeout, no further moves SHALL be accepted.

#### Scenario: Board state locking on resignation
- **GIVEN** a game in progress with active sub-board and unfilled cells
- **WHEN** a resignation action is applied for Player 'O'
- **THEN** `gameWinner` resolves to `'X'`, `terminationReason` resolves to `'resignation'`, and subsequent `applyMove` calls return `isValid = false`.

#### Scenario: Board state locking on timeout
- **GIVEN** a game in progress where Player 'X' time runs out
- **WHEN** a timeout termination event is processed
- **THEN** `gameWinner` resolves to `'O'`, `terminationReason` resolves to `'timeout'`, and subsequent `applyMove` calls are rejected.
