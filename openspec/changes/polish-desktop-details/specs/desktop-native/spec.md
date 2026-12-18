# Spec Delta

## ADDED Requirements

### Requirement: No Inactive Controls
The desktop application SHALL NOT show enabled controls that have no action, nor describe features that a screen does not have.

#### Scenario: Saved Replays
- **GIVEN** a player with saved replays
- **WHEN** they open Saved Replays
- **THEN** every enabled button performs its action

### Requirement: Readable Load Errors
When data cannot be loaded, desktop screens SHALL show a short message in the selected language and a retry action, and SHALL NOT show raw database text or placeholders without end.

#### Scenario: Ranking fails to load on Home
- **GIVEN** a request for the ranking that fails
- **WHEN** Home is shown
- **THEN** the ranking card shows a message and Retry
