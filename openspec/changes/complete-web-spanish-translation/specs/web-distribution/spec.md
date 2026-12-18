# Spec Delta

## ADDED Requirements

### Requirement: Complete Interface Translation
With a supported language selected, all interface text in the web application SHALL appear in that language, including dialogs, tooltips, accessible names and error messages. Dates and numbers SHALL follow the same language.

#### Scenario: Playing in Spanish
- **GIVEN** Spanish is selected
- **WHEN** the user plays a match to the end
- **THEN** the turn text, tabs, buttons, dialogs and result appear in Spanish

#### Scenario: Service error
- **GIVEN** Spanish is selected
- **WHEN** signing in fails because of wrong credentials
- **THEN** the error is shown in Spanish

### Requirement: Initial Language Detection
On the first visit, the web application SHALL use the browser's preferred language when it is supported, and English otherwise. A language chosen by the user SHALL take priority on later visits.

#### Scenario: First visit from a Spanish browser
- **GIVEN** a visitor with no saved language and a browser set to Spanish
- **WHEN** they open the application
- **THEN** the interface appears in Spanish

#### Scenario: Saved choice
- **GIVEN** a user who chose English in a browser set to Spanish
- **WHEN** they return
- **THEN** the interface appears in English
