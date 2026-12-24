## ADDED Requirements

### Requirement: Account Deletion
A signed-in player SHALL be able to delete their account from the mobile app and from a public web page, after a confirmation. The server SHALL delete the account and its data at once, except matches against other registered players, which stay in those players' history without the deleted player's name or id. A deletion during a match in progress SHALL be refused without changing anything.

#### Scenario: Deleting an account
- **GIVEN** a signed-in player with friends, statistics and matches
- **WHEN** they confirm the deletion
- **THEN** the account and its data no longer exist, the session ends, and their opponents keep the shared matches against "Deleted player"

#### Scenario: Match in progress
- **GIVEN** a player with an online match in progress
- **WHEN** they confirm the deletion
- **THEN** nothing is deleted and the app says to finish the match first

### Requirement: Public Privacy Policy
The web application SHALL publish the privacy policy and the account deletion instructions at `/privacy` and `/delete-account`, readable without signing in, in English and Spanish.

#### Scenario: Visitor without an account
- **GIVEN** a visitor without a session
- **WHEN** they open `/privacy` or `/delete-account`
- **THEN** the page is shown instead of the sign-in form
