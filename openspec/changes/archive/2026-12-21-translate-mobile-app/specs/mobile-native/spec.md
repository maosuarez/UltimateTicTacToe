# Spec Delta

## ADDED Requirements

### Requirement: Working Mobile Language Choice
The language chosen in mobile Settings SHALL apply at once to all visible text and SHALL remain after a restart. On first launch the app SHALL use the phone's language when it is English or Spanish, and English otherwise.

#### Scenario: Choosing Spanish
- **GIVEN** the app in English
- **WHEN** the player chooses Español
- **THEN** every visible text changes to Spanish without a restart

#### Scenario: Restart
- **GIVEN** a player who chose Español
- **WHEN** they close and reopen the app
- **THEN** the interface is in Spanish
