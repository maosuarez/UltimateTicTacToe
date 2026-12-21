# Spec Delta

## ADDED Requirements

### Requirement: Guest Session Restoration
The web application SHALL recognize a restored anonymous session as a guest session. Guest status SHALL depend on the session itself, not on the user having pressed the guest button during the current page load.

#### Scenario: Guest reloads the page
- **GIVEN** a guest with an active anonymous session
- **WHEN** they reload any page
- **THEN** they are still shown as a guest, with the same guest username and the guest account settings

#### Scenario: Guest links an account
- **GIVEN** a guest whose session was restored after a reload
- **WHEN** they successfully link a Google or GitHub identity
- **THEN** they are no longer treated as a guest and their username is preserved

### Requirement: Non-Empty Player Name
The web application SHALL always use a non-empty player name when a match or room is created or joined. It SHALL use the profile username when available and otherwise a localized fallback name.

#### Scenario: Guest starts a game after reloading
- **GIVEN** a guest has reloaded `/create`
- **WHEN** they start a local game
- **THEN** the action is enabled and the match uses their guest username

#### Scenario: Profile is still loading
- **GIVEN** a signed-in user whose profile has not loaded
- **WHEN** they open `/create`
- **THEN** the start action is available and a non-empty fallback name is used
