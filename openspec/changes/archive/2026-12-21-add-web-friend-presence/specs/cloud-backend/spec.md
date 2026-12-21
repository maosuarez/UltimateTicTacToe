# Spec Delta

## ADDED Requirements

### Requirement: Friend Presence
The system SHALL share whether a signed-in user is online, away or offline with their accepted friends in real time. A user SHALL be online while at least one of their sessions is active, and away when every session has been hidden for 5 minutes.

#### Scenario: Friend comes online
- **GIVEN** two accepted friends, one of them offline
- **WHEN** the offline friend opens the application
- **THEN** the other sees them online within 5 seconds

#### Scenario: Last session closes
- **GIVEN** a user with two open sessions
- **WHEN** they close one and then the other
- **THEN** friends see them online after the first and offline within 60 seconds of the second

### Requirement: Presence Privacy
Only the user and their accepted friends SHALL be able to read the user's presence, and only the user SHALL be able to publish it.

#### Scenario: Stranger tries to read presence
- **GIVEN** a signed-in user who is not an accepted friend
- **WHEN** they subscribe to another user's presence
- **THEN** access is denied

#### Scenario: Friendship ends
- **GIVEN** two friends who can see each other's presence
- **WHEN** either removes the friendship
- **THEN** neither can subscribe to the other's presence again
