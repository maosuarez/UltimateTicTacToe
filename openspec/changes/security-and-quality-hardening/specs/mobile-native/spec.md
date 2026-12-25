## MODIFIED Requirements

### Requirement: Mandatory Mobile Authentication Gate
The mobile application SHALL require an active authenticated session or an explicit guest mode selection before permitting access to gameplay or account screens. Entering as a guest SHALL work without a connection. A guest who goes online SHALL get an anonymous session first, and SHALL still be treated as a guest on every screen.

#### Scenario: Launching mobile application while unauthenticated
- **GIVEN** a mobile user opening `apps/mobile` without an active session
- **WHEN** the initial session check completes
- **THEN** the mobile app presents the Login / Register / Guest screen, blocking access to game mode selection until authenticated or guest mode is confirmed.

#### Scenario: Guest goes online
- **GIVEN** a guest without a session
- **WHEN** they open online play
- **THEN** the app signs them in anonymously and they can create, join or find a match

#### Scenario: Guest goes online without a connection
- **GIVEN** a guest without a session or a connection
- **WHEN** they open online play
- **THEN** the app says that it could not connect and offers a retry
