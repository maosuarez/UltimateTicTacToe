# Spec Delta

## ADDED Requirements

### Requirement: Mobile Load Failures
When data cannot be loaded, the mobile app SHALL show a readable error with a retry action, and SHALL NOT present the failure as empty data or show a signed-in player as a guest.

#### Scenario: Friends fail to load
- **GIVEN** a signed-in player with friends while the server is unreachable
- **WHEN** they open Friends
- **THEN** an error with Retry is shown instead of "No friends yet"

#### Scenario: Cloud history fails
- **GIVEN** a player with local matches while the server is unreachable
- **WHEN** they open History
- **THEN** the local matches are listed with a notice that cloud matches could not be loaded

### Requirement: Mobile Room Connection Failures
The mobile lobby SHALL offer a retry when the connection fails, and SHALL tell the player when a room does not exist or does not answer.

#### Scenario: Unknown room code
- **GIVEN** a code that no host is using
- **WHEN** the player joins with it
- **THEN** the lobby reports that the room was not found and offers a way back
