## ADDED Requirements

### Requirement: Desktop Language Persistence
The native backend SHALL provide an IPC command or rely on Tauri's store plugin to persist and retrieve the user's selected language preference locally.

#### Scenario: Saving language preference on desktop
- **GIVEN** the user selects a new language in the desktop app
- **WHEN** the preference is saved
- **THEN** it persists locally via Tauri storage or SQLite so that the preference is retained on subsequent launches.
