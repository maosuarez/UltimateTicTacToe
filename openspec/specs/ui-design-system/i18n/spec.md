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
