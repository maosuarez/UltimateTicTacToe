# Spec Delta

## ADDED Requirements

### Requirement: Local Clock Increment
In a timed local match, the mover's clock SHALL gain the configured increment after each valid move. An invalid move SHALL NOT change any clock.

#### Scenario: Increment after a valid move
- **GIVEN** a local 5+3 match where Player X has 4:50 left
- **WHEN** Player X makes a valid move
- **THEN** Player X's clock shows 4:53 and Player O's clock starts running

#### Scenario: Invalid move
- **GIVEN** a local match with an increment
- **WHEN** a move is rejected
- **THEN** neither clock gains time

### Requirement: Unlimited Local Clock
A local match created without a time limit SHALL show an unlimited indicator instead of a time, SHALL NOT count down and SHALL NOT end by timeout.

#### Scenario: No-limit game
- **GIVEN** a local match created with no limit
- **WHEN** the match is in progress
- **THEN** both players see the unlimited indicator and no time elapses
