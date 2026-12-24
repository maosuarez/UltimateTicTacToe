## ADDED Requirements

### Requirement: Sent and Received Friend Requests
Every client SHALL list the pending friend requests the user received apart from those they sent. A sent request SHALL be shown as pending and SHALL be cancelable until it is answered. A player with a pending request in either direction SHALL NOT be suggested.

#### Scenario: Adding a suggested player
- **GIVEN** a player listed as a suggestion
- **WHEN** the user adds them
- **THEN** the player leaves the suggestions and appears among the sent requests as pending

#### Scenario: Canceling a sent request
- **GIVEN** a pending request the user sent
- **WHEN** they cancel it
- **THEN** it leaves the list, and a request accepted in the meantime stays as a friendship

#### Scenario: Request that already existed
- **GIVEN** a list loaded before the request was sent from another device
- **WHEN** the user adds the same player again
- **THEN** the failure is explained and the lists are refreshed to show the pending request

#### Scenario: Both players ask
- **GIVEN** a pending request received from a player
- **WHEN** the user adds that same player
- **THEN** the received request is accepted and no second request is created
