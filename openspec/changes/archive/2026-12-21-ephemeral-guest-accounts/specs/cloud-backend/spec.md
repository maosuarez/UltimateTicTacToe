## ADDED Requirements

### Requirement: Ephemeral Guest Accounts
An anonymous (guest) account SHALL be temporary. It SHALL never appear in the ranking, never change any rating and never store matches of its own. It SHALL be deleted when the guest signs out, and at the latest 24 hours after its creation. A registered opponent SHALL keep their history of matches against a deleted guest.

#### Scenario: Guest signs out
- **GIVEN** a guest with no running online match
- **WHEN** they sign out
- **THEN** the anonymous user, profile and stats are deleted

#### Scenario: Guest never signs out
- **GIVEN** a guest account older than 24 hours
- **WHEN** the scheduled purge runs
- **THEN** the account is deleted

#### Scenario: Ranking
- **GIVEN** existing guest accounts
- **WHEN** the ranking is loaded
- **THEN** none of them is listed

#### Scenario: Guest links an account
- **GIVEN** a guest who links a provider identity
- **WHEN** the link succeeds
- **THEN** the account is permanent and eligible for the ranking
