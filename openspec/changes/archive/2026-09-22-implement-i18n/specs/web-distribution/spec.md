## ADDED Requirements

### Requirement: Web Language Persistence
The web application SHALL persist the user's language preference using `localStorage` or another browser-native storage API.

#### Scenario: Saving language preference on web
- **GIVEN** the user selects a new language in the web app
- **WHEN** the preference is saved
- **THEN** it persists in the browser's storage, ensuring the selected language is restored when the user refreshes or reopens the web app.
