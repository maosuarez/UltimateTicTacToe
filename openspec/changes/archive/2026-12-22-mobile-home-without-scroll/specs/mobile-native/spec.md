## MODIFIED Requirements

### Requirement: Mobile Home Screen
The mobile home screen SHALL offer AI, online and local play in a selector with a single Play button, and SHALL fit without scrolling at the default text size on phones of 360x640 dp or more. For AI play it SHALL also offer the choice of rival. It SHALL show a decorative board that plays a legal game by itself. The board SHALL stay still when the system asks for reduced motion and SHALL be hidden from screen readers.

#### Scenario: Reduced motion
- **GIVEN** the system asks for reduced motion
- **WHEN** the home screen opens
- **THEN** the board shows the finished game without moving

#### Scenario: Playing against a bot from Home
- **GIVEN** AI play is chosen on the home screen
- **WHEN** the player chooses a rival and taps Play
- **THEN** the game against it starts at once

#### Scenario: Changing the way to play
- **GIVEN** the home screen
- **WHEN** the player chooses online or local play
- **THEN** the rivals give way to a description, the Play button stays in place, and Play opens that way to play

#### Scenario: Coming back
- **GIVEN** a player who chose a way to play and opened it
- **WHEN** they return to the home screen
- **THEN** it is still chosen

### Requirement: Mobile AI Opponents
The mobile app SHALL let any player, guests included, play against the built-in `easy`, `medium` and `hard` bots without a connection. The player SHALL be X and move first. The search SHALL give the thread back regularly so the interface keeps responding.

#### Scenario: Starting a game against a bot
- **GIVEN** AI play is chosen on the home screen
- **WHEN** the player chooses one of the three bots and taps Play
- **THEN** a game against it starts, with no connection needed

#### Scenario: The bot is thinking
- **GIVEN** a game against a bot
- **WHEN** it is the bot's turn
- **THEN** the screen says it is thinking, the board accepts no moves and every other control keeps responding

#### Scenario: Leaving while the bot thinks
- **GIVEN** a bot is choosing its move
- **WHEN** the player leaves or starts another game
- **THEN** the search stops and its move is never played

#### Scenario: Saving a game against a bot
- **GIVEN** a finished game against a bot
- **WHEN** the player saves it
- **THEN** it is stored with mode `ai` and the bot's canonical name, and History shows it as Victory, Defeat or Draw
