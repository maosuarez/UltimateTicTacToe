# Spec Delta

## ADDED Requirements

### Requirement: Mobile Sign-In Parity
The mobile app SHALL accept a username or an email at sign-in and SHALL offer a password reset request, as web and desktop do.

#### Scenario: Signing in with a username
- **GIVEN** a registered player
- **WHEN** they enter their username and the correct password
- **THEN** they are signed in

### Requirement: Accurate Mobile App Information
The mobile app SHALL show the real released version, and SHALL NOT ask a signed-in player to sign in.

#### Scenario: Version in Settings
- **GIVEN** an app built from version 0.6.2
- **WHEN** the player opens Settings
- **THEN** it shows 0.6.2
