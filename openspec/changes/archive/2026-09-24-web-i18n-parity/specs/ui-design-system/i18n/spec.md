## ADDED Requirements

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
