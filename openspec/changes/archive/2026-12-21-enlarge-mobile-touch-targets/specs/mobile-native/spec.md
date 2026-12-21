# Spec Delta

## ADDED Requirements

### Requirement: Mobile Touch Area Size
Every mobile control except board cells SHALL have a touch area of at least 44x44 points. Board cells SHALL be at least 36 points wide on a screen 390 points wide and at least 33 on one 360 wide.

#### Scenario: Board on a 390-point phone
- **GIVEN** a game on a screen 390 points wide
- **WHEN** the board is shown
- **THEN** each cell is at least 36 points wide and the board does not scroll sideways

#### Scenario: Declining a friend request
- **GIVEN** a pending friend request
- **WHEN** the player taps near the edge of the decline button
- **THEN** the tap is registered within a 44x44 area

### Requirement: Mobile Back Buttons
Every mobile screen that is not a tab SHALL show a control to go back.

#### Scenario: Leaving Settings
- **GIVEN** a player on the Settings screen
- **WHEN** they tap the back control
- **THEN** the previous screen is shown
