# Spec Delta

## ADDED Requirements

### Requirement: Defined Design Tokens Only
Web and desktop SHALL only use CSS variables that are defined, and dialogs SHALL have an opaque surface background in every theme. An automated test SHALL fail when an undefined variable is used.

#### Scenario: Resign dialog in the light theme
- **GIVEN** the desktop app in the light theme during a match
- **WHEN** the player presses Resign
- **THEN** the dialog has a solid light background, and its title, text and both buttons are readable

#### Scenario: Undefined variable
- **GIVEN** a component that uses a variable no stylesheet defines
- **WHEN** the tests run
- **THEN** they fail and name the variable and the file
