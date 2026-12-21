# Spec Delta

## ADDED Requirements

### Requirement: Android Back Navigation
On Android, Back SHALL close an open dialog, or return to the previous screen, or go from a tab to Play. It SHALL close the app only from Play. During a game in progress it SHALL ask for confirmation before leaving.

#### Scenario: Back from a secondary screen
- **GIVEN** a player who opened Settings from Profile
- **WHEN** they press Back
- **THEN** Profile is shown and the app stays open

#### Scenario: Back during an online match
- **GIVEN** an online match in progress
- **WHEN** the player presses Back and chooses to stay
- **THEN** the match continues and the connection is not interrupted
