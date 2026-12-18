# Spec Delta

## ADDED Requirements

### Requirement: Web Replay Loading States
The web replay page SHALL load the moves as soon as the match data is available, and SHALL never be blank: it SHALL show a loading, not found, no recorded moves or error state, each with a way to go back.

#### Scenario: Opening a saved match
- **GIVEN** a signed-in player with a stored match of 45 moves
- **WHEN** they open its replay from any page that links to it
- **THEN** the board and playback controls appear and all 45 moves can be stepped through

#### Scenario: Match without recorded moves
- **GIVEN** a stored match that has no moves
- **WHEN** its replay is opened
- **THEN** the page says that no moves were recorded and offers a way back
