# Spec Delta

## ADDED Requirements

### Requirement: No Names Derived From Email
No application SHALL show, send or store a player name built from an email address. Signed-in players SHALL appear by their profile username. While the profile is loading, the application SHALL show a neutral placeholder and SHALL NOT create or join a room.

#### Scenario: Hosting a public room
- **GIVEN** a player with username `nova` and an email that starts with `jane.doe`
- **WHEN** they create a public room
- **THEN** the room list, the lobby and the match show `nova`, and no message or stored row contains `jane.doe`

#### Scenario: Profile not loaded yet
- **GIVEN** a signed-in player whose profile is still loading
- **WHEN** they open the Create page
- **THEN** creating an online room is unavailable until the username is known
