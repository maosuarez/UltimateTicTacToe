## MODIFIED Requirements

### Requirement: Mobile AI Opponents
The mobile app SHALL let any player, guests included, play against the built-in `easy`, `medium` and `hard` bots without a connection. Who is X and moves first SHALL be drawn (see ai-engine, Drawn First Player Against Bots). The search SHALL give the thread back regularly so the interface keeps responding.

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
- **GIVEN** a game against a bot
- **WHEN** it finishes
- **THEN** it is stored with mode `ai` and the bot's canonical name, and History shows it as Victory, Defeat or Draw

#### Scenario: Beating a bot
- **GIVEN** a player who beats the `easy` or `medium` bot
- **WHEN** the result shows
- **THEN** the main action starts a game against the next harder bot, and Rematch is the second one

#### Scenario: Any other ending against a bot
- **GIVEN** a defeat, a draw, or a victory over the `hard` bot
- **WHEN** the result shows
- **THEN** the main action is Rematch and the second one goes to the choice of level
