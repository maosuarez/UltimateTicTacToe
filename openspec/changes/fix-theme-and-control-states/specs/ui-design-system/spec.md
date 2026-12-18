# Spec Delta

## ADDED Requirements

### Requirement: Themed Locked Boards
Locked sub-boards on web and desktop SHALL use a color defined for the current theme, so that their marks stay readable and the allowed sub-board is clearly distinguished.

#### Scenario: Locked boards in the light theme
- **GIVEN** a game in the light theme where only one sub-board may be played
- **WHEN** the board is shown
- **THEN** the other sub-boards look inactive but remain light, with readable marks

### Requirement: Independent Warning Color
Warning and destructive controls SHALL use their own color, which SHALL NOT change when a player color is customized.

#### Scenario: Custom color for Player O
- **GIVEN** a user who changes the Player O color to green
- **WHEN** the match screen is shown
- **THEN** Player O's marks are green and the Resign button keeps the warning color

### Requirement: Recognizable Control States
Disabled controls SHALL look different from enabled ones, and the selected option in a group SHALL be recognizable in both themes, on web and desktop.

#### Scenario: Lobby with one player
- **GIVEN** a desktop lobby with one of two players
- **WHEN** the host sees Start Match
- **THEN** the button looks disabled
