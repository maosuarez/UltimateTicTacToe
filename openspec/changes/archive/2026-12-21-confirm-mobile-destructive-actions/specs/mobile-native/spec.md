# Spec Delta

## ADDED Requirements

### Requirement: Confirmation of Destructive Actions
The mobile app SHALL ask for confirmation before it erases a game in progress, clears local history, removes a friend or signs out, and SHALL change nothing when the user cancels.

#### Scenario: New game during a game
- **GIVEN** a local game with at least one move
- **WHEN** the player taps New game and cancels
- **THEN** the game continues unchanged

#### Scenario: New game after the end
- **GIVEN** a local game that has ended
- **WHEN** the player taps New game
- **THEN** a new game starts without a confirmation
