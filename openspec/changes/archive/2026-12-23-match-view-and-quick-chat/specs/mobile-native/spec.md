## ADDED Requirements

### Requirement: Mobile Match View
Games against the AI, online and on one phone SHALL share one view: the rival's card above the board, the player's own card below it and one bottom bar with the actions. The card of who plays SHALL stand out in the color of their mark and say it is their turn, and a soft light in that color SHALL come from their side of the screen. Cards SHALL show the clock online and the sub-boards won otherwise. The view SHALL fit a 360x640 screen without scrolling.

#### Scenario: The rival's turn online
- **GIVEN** an online match
- **WHEN** it is the rival's turn
- **THEN** their card and the sub-board they must play in take the color of their mark, and the board accepts no moves

#### Scenario: Connection lost
- **GIVEN** an online match
- **WHEN** the connection drops
- **THEN** a notice over the board says so, the board accepts no moves, Chat is disabled and Options still opens

#### Scenario: Little time left
- **GIVEN** an online match with a clock
- **WHEN** a player has 30 seconds or less
- **THEN** their clock is marked in red

#### Scenario: Resigning
- **GIVEN** an online match
- **WHEN** the player opens Options and taps Resign
- **THEN** a confirmation is shown before the match ends

#### Scenario: Reduced motion
- **GIVEN** the system asks for reduced motion
- **WHEN** the turn changes or a message arrives
- **THEN** cards, light and message change without animation

### Requirement: Mobile Quick Match Settings
The match view SHALL offer settings that apply at once and are kept on the phone: vibrate on each move, on Android, and confirm each move.

#### Scenario: Confirming moves
- **GIVEN** "Confirm each move" is on
- **WHEN** the player taps a free cell
- **THEN** the cell is only marked, and a second tap on it plays the move

### Requirement: Mobile Match Chat
During an online match the Chat action SHALL open the shared list of phrases and stickers. Choosing one SHALL send it and close the list. Each message SHALL show for about 3 seconds beside its sender's card, or over it when there is no free height, with no history.

#### Scenario: Receiving a message
- **GIVEN** an online match
- **WHEN** the rival sends a sticker
- **THEN** it shows beside the rival's card and goes away by itself, without covering the board
