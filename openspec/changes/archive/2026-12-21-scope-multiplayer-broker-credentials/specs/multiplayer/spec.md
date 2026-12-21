# Spec Delta

## ADDED Requirements

### Requirement: Scoped Broker Credentials
Clients SHALL connect to the multiplayer broker with a short-lived credential issued by the server to a signed-in or guest user. The credential SHALL allow access only to the requested room or match. No shared or permanent broker credential SHALL be delivered to clients.

#### Scenario: Request without a session
- **GIVEN** a visitor without a valid session
- **WHEN** they request a broker credential
- **THEN** the request is rejected and no credential is returned

#### Scenario: Access to another room
- **GIVEN** a player with a credential for one room
- **WHEN** they try to subscribe or publish in another room
- **THEN** the broker denies it

#### Scenario: Match of other players
- **GIVEN** a user who is not a participant in an active match
- **WHEN** they request a credential for that match
- **THEN** the request is rejected

### Requirement: Uninterrupted Credential Renewal
Clients SHALL renew their credential before it expires and when they change from a room to its match, without losing moves or chat messages.

#### Scenario: Long match
- **GIVEN** a match that lasts longer than one credential
- **WHEN** the credential is renewed
- **THEN** play continues and no move is lost or applied twice
