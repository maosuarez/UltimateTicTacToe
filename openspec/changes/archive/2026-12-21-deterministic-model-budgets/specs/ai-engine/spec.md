# Spec Delta

## ADDED Requirements

### Requirement: Deterministic Custom Model Budget
A custom model's move SHALL be determined by its IR, the game state, a fixed per-move node budget and an RNG seed, and SHALL NOT depend on wall-clock time or machine load. Every node evaluation and every rollout move SHALL consume budget. The wall-clock move timeout SHALL remain only as a safety cap; a move cut by it SHALL be flagged as timed out.

#### Scenario: Same move on fast and slow clocks
- **GIVEN** a model whose search exceeds the node budget, a fixed state and seed
- **WHEN** it chooses a move with a 50 ms wall clock and again with a 5 s wall clock, both larger than the time the budget needs
- **THEN** both calls return the same move

#### Scenario: Reproducible randomness
- **GIVEN** a model using `random_noise` and a fixed seed
- **WHEN** it chooses a move twice from the same state
- **THEN** both moves are identical
