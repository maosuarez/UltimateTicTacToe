# Spec Delta

## ADDED Requirements

### Requirement: Python Agent Move Validation
The runner SHALL validate every move returned by a Python agent before returning it: both coordinates SHALL be integers within `0..=8` without lossy conversion, and the move SHALL be a member of the `valid_moves` sent in the same request. Any other answer SHALL fail with kind `invalidResponse`, naming the offending value.

#### Scenario: Out-of-range coordinate
- **GIVEN** an agent that answers `{"move": [300, 0]}`
- **WHEN** the runner parses the answer
- **THEN** the command fails with kind `invalidResponse` mentioning `300`, and no move is returned

#### Scenario: Non-integer coordinate
- **GIVEN** an agent that answers `{"move": [1.5, 0]}`
- **WHEN** the runner parses the answer
- **THEN** the command fails with kind `invalidResponse`

#### Scenario: In-range but illegal move
- **GIVEN** `valid_moves` is `[[0, 0], [0, 1]]` and the agent answers `[4, 4]`
- **WHEN** the runner validates the answer
- **THEN** the command fails with kind `invalidResponse` mentioning "illegal move [4, 4]"

#### Scenario: Legal move
- **GIVEN** `valid_moves` contains `[0, 1]` and the agent answers `[0, 1]`
- **WHEN** the runner validates the answer
- **THEN** the command returns `{ macroRow: 0, macroCol: 1 }`
