# Spec Delta

## ADDED Requirements

### Requirement: Reproducible Tournament Games
Each tournament SHALL have a seed, and each game SHALL derive its RNG seed from the tournament seed and its game index. Replays SHALL store the game seed and the budget semantics version. Re-running a tournament with the same models and seed SHALL produce identical games regardless of worker count or machine load, except for games flagged as timed out.

#### Scenario: Identical re-run
- **GIVEN** a finished tournament with seed S
- **WHEN** it is run again with the same models, seed S and a different worker count
- **THEN** every replay is move-for-move identical

#### Scenario: Legacy replays
- **GIVEN** a replay recorded before this change
- **WHEN** it is loaded
- **THEN** it is shown normally and marked as not reproducible
