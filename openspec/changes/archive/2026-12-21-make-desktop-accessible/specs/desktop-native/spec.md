# Spec Delta

## ADDED Requirements

### Requirement: Desktop Keyboard Operation
Every interactive control on desktop outside the AI Builder canvas SHALL be reachable and usable with the keyboard, with visible focus and an exposed name, role and state. This includes the option cards, the settings and the game board.

#### Scenario: Creating a game with the keyboard
- **GIVEN** the Create screen
- **WHEN** the player uses only Tab, arrow keys and Enter
- **THEN** they can choose a mode and a time and start the game

#### Scenario: Playing with the keyboard
- **GIVEN** a local game in progress
- **WHEN** the player moves to an allowed empty cell and presses Enter
- **THEN** the move is played

### Requirement: Desktop Text Contrast
Text on desktop SHALL have a contrast ratio of at least 4.5:1, or 3:1 for large text, in both themes.

#### Scenario: Small grey text
- **GIVEN** captions on the sidebar and on cards
- **WHEN** the contrast is measured in either theme
- **THEN** it is at least 4.5:1
