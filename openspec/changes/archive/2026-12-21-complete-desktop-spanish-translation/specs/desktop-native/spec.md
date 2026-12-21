# Spec Delta

## ADDED Requirements

### Requirement: Complete Desktop Translation
All visible text on desktop SHALL follow the selected language, including statuses, errors, dates and dialogs. Services and stored data SHALL use language-neutral values that are translated when shown.

#### Scenario: Friends in English
- **GIVEN** the interface in English and a friend who is offline
- **WHEN** the Friends screen is shown
- **THEN** the status is shown in English

#### Scenario: AI opponent in history
- **GIVEN** a game against the hard AI stored while the interface was in Spanish
- **WHEN** the history is opened in English
- **THEN** the difficulty is shown in English
