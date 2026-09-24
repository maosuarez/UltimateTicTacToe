# Internationalization (i18n) Specification

## Purpose
Defines the internationalization (i18n) framework integration, translation extraction, language selection UI, and preference persistence mechanisms across all platforms.

## Requirements

### Requirement: Centralized i18n Dictionary
The system SHALL extract all hardcoded user-facing strings into centralized translation dictionaries (e.g., JSON files) managed by an i18n framework (like `i18next`).

#### Scenario: Rendering UI text
- **WHEN** a component renders user-facing text
- **THEN** it resolves the text dynamically via a translation hook or function using a string key instead of hardcoded strings.

### Requirement: Language Selection UI
The system SHALL provide a unified language switcher component in the application settings accessible from all primary views.

#### Scenario: User changes language
- **WHEN** the user selects a new language (e.g., Spanish) from the settings menu
- **THEN** the application immediately updates all rendered text to the target language without requiring a full reload.

### Requirement: Language Persistence
The system SHALL persist the user's language preference across sessions using the appropriate platform-specific storage mechanism.

#### Scenario: User restarts application
- **WHEN** the application starts up
- **THEN** it reads the persisted language preference and initializes the i18n framework with that language, falling back to English if no preference is found.

### Requirement: Achievement Catalog Localization
The system SHALL localize all achievement catalog items (names and descriptions) and achievement view status strings through centralized i18n dictionaries. When rendering the achievements screen, the view SHALL resolve each achievement's name and description dynamically using the current active language dictionary (`achievements.items.<id>.name` and `achievements.items.<id>.description`), falling back to remote record values if a key is absent. All achievements interface chrome (headers, progress metrics, status tags, and relative timestamps) SHALL be localized.

#### Scenario: Viewing achievements in English
- **GIVEN** a user viewing the achievements screen with application language set to English
- **WHEN** the achievement catalog renders
- **THEN** all achievement cards display English names (e.g. "First Blood", "Speedster") and English descriptions (e.g. "Win your first match", "Win in fewer than 30 moves").
- **AND** the header, progress labels, and unlock chips display English text.

#### Scenario: Switching language to Spanish
- **GIVEN** a user changes application language preference to Spanish
- **WHEN** the achievements screen renders
- **THEN** all achievement cards display Spanish names (e.g. "Primera sangre", "Velocista") and Spanish descriptions (e.g. "Gana tu primera partida", "Gana en menos de 30 movimientos").
- **AND** interface chrome displays Spanish labels ("Progreso total", "Desbloqueado", etc.).

### Requirement: Web Application Internationalization Parity
The web application SHALL implement internationalization using the shared i18n dictionaries (`en` and `es`) with full feature parity with desktop. All primary navigation items, views (Home, Play, Create, Join, Lobby, Settings, Achievements, Friends, Ranking, Replays, Profile, Account/Auth), and feedback dialogs SHALL resolve user-facing copy through `useTranslation()` (`t(...)`). The web Settings page SHALL provide a Language switcher allowing instant toggling between English and Spanish without page reload, and the chosen language SHALL be persisted in storage across sessions.

#### Scenario: Toggling language to Spanish on web
- **GIVEN** a user on the web application viewing `/settings` with English active
- **WHEN** the user selects "Español" in the Language setting
- **THEN** `settingsStore` updates `language` to `'es'`
- **AND** `i18n.changeLanguage('es')` updates all visible navigation items, page titles, cards, and buttons to Spanish immediately without a page refresh.

#### Scenario: Persisted language preference on page reload
- **GIVEN** a user who previously selected Spanish in the web app
- **WHEN** the user reloads the page or opens a new session
- **THEN** the web application initializes `i18n` with the persisted language preference (`'es'`)
- **AND** all views render in Spanish from startup.

#### Scenario: Full web navigation parity
- **GIVEN** Spanish language is active in the web app
- **WHEN** viewing the primary sidebar navigation
- **THEN** all links display localized labels: "Inicio" (Home), "Jugar" (Play), "Crear Partida" (Create Game), "Unirse a Partida" (Join Game), "Lobby Actual" (Current Lobby), "Logros" (Achievements), "Clasificación" (Ranking), "Amigos" (Friends), and "Repeticiones" (Replays).
