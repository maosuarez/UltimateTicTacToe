# Spec Delta

## ADDED Requirements

### Requirement: Guest Sign-In From Settings
A guest on desktop SHALL be able to open the login page from Settings and to return without losing the guest session. No navigation action SHALL lead to an empty screen.

#### Scenario: Guest signs in
- **GIVEN** a guest on the Account section of Settings
- **WHEN** they press Sign In
- **THEN** the login page appears and they can sign in

#### Scenario: Guest cancels
- **GIVEN** a guest who opened the login page from Settings
- **WHEN** they cancel
- **THEN** they return to the app with the same guest name

### Requirement: Sign-Out Confirmation Everywhere
Every sign-out action on desktop SHALL ask for confirmation before the session ends.

#### Scenario: Signing out from Settings
- **GIVEN** a signed-in player on the Account section
- **WHEN** they press Sign Out
- **THEN** a confirmation appears, and cancelling keeps them signed in
