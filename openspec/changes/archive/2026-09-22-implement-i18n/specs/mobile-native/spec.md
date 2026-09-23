## MODIFIED Requirements

### Requirement: Native Storage Adapter for Mobile
The mobile app SHALL persist local-only data (settings, language preferences, match history) through a mobile-native storage adapter (e.g. AsyncStorage or an on-device SQLite binding) instead of Tauri IPC or browser storage APIs.

#### Scenario: Saving a theme preference on mobile
- **GIVEN** the user changes their theme preference in the mobile app
- **WHEN** the preference is saved
- **THEN** it persists via the mobile-native storage adapter without invoking Tauri IPC or any browser storage API.

#### Scenario: Saving a language preference on mobile
- **GIVEN** the user changes their language preference in the mobile app
- **WHEN** the preference is saved
- **THEN** it persists via the mobile-native storage adapter without invoking Tauri IPC or any browser storage API, ensuring the language is retained across app restarts.
