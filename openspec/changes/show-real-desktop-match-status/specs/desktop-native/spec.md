# Spec Delta

## ADDED Requirements

### Requirement: Truthful Match and Lobby Status
The desktop match and lobby screens SHALL show only real information about the mode, connection and duration. The lobby SHALL distinguish connecting, connected and failed, and SHALL offer a retry after a failure.

#### Scenario: Online game
- **GIVEN** an online match on desktop
- **WHEN** the match panel is shown
- **THEN** it says that the game is online and shows the real connection state, without a latency figure

#### Scenario: Server unreachable
- **GIVEN** a player who creates a room while the multiplayer server cannot be reached
- **WHEN** the connection fails
- **THEN** the lobby shows the failure with a Retry action, and never says Online

### Requirement: Resignation Confirmation Setting
Desktop SHALL respect the "Confirm resignation" setting in local and AI games. Online games SHALL always ask for confirmation.

#### Scenario: Setting turned off
- **GIVEN** the setting is off and a local game is in progress
- **WHEN** the player presses Resign
- **THEN** the game ends without a confirmation
