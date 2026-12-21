# Spec Delta

## ADDED Requirements

### Requirement: Match Dialogs at Every Width
The result and resign dialogs on the web match screen SHALL be visible and usable at every supported window width, and opening one SHALL NOT move, resize or hide the board.

#### Scenario: Game ends in a narrow window
- **GIVEN** a local game in a window 768px wide
- **WHEN** the game ends
- **THEN** the result dialog is visible with its actions, and the board stays in place behind it

#### Scenario: Resigning in a narrow window
- **GIVEN** a game in progress in a window 1024px wide
- **WHEN** the player presses Resign
- **THEN** the confirmation dialog is visible
