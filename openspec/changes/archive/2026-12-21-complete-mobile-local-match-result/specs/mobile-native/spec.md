# Spec Delta

## ADDED Requirements

### Requirement: Mobile Local Match Summary
When a local game ends on mobile, the app SHALL show the winner, boards won, moves and duration, with Rematch, Save and Home actions.

#### Scenario: Local game ends
- **GIVEN** a local game on mobile
- **WHEN** a player wins
- **THEN** the summary appears, and Rematch starts a new game with the same names and settings

### Requirement: Single Entry per Match in Mobile History
Mobile history SHALL list each match once, even when it is stored both on the phone and in the cloud, and SHALL describe matches between accounts as Victory, Defeat or Draw from the player's side.

#### Scenario: Match stored in both places
- **GIVEN** an online match stored by the server and on the phone
- **WHEN** the player opens History
- **THEN** it appears once, as Victory if the player won
