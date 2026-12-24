## MODIFIED Requirements

### Requirement: Replay Entry Points
Every replay action on desktop SHALL open the match it belongs to. The result window SHALL open the game that has just finished from the moves in memory, without needing an account or a connection.

#### Scenario: Replay from the result window
- **GIVEN** a guest who has just finished a local game
- **WHEN** they press View Replay
- **THEN** the replay shows that game with all its moves

#### Scenario: Replay from Home
- **GIVEN** a recent match listed on Home
- **WHEN** the player presses its replay button
- **THEN** the replay of that match opens

#### Scenario: Replay from History
- **GIVEN** the finished matches of the account in History, by day and filtered by mode
- **WHEN** the player presses a match
- **THEN** the replay of that match opens, without a separate Saved Replays screen

### Requirement: No Inactive Controls
The desktop application SHALL NOT show enabled controls that have no action, nor describe features that a screen does not have.

#### Scenario: Saved Replays
- **GIVEN** a player with finished matches
- **WHEN** they open History
- **THEN** every enabled button performs its action

## ADDED Requirements

### Requirement: Move Confirmation
Desktop SHALL offer a setting, off by default, that asks for confirmation of each move. With it on, the first press SHALL choose a cell and the second press on that cell SHALL play it.

#### Scenario: Changing the choice
- **GIVEN** the setting is on and a cell chosen
- **WHEN** the player presses another allowed cell
- **THEN** the choice moves there and nothing is played

### Requirement: Account Access and Deletion
Desktop settings SHALL show which sign-in methods are linked, link the others, change the password and delete the account. Deletion SHALL ask for confirmation, SHALL be unavailable while the player is in an online room, and SHALL end the session only after the server confirms it.

#### Scenario: Deletion fails
- **GIVEN** a player who confirms the deletion without a connection
- **WHEN** the request fails
- **THEN** the reason is shown and the session stays open
