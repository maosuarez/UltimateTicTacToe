## RENAMED Requirements
- FROM: `### Requirement: Mobile Local Match Summary`
- TO: `### Requirement: Mobile Match Result`

## MODIFIED Requirements
### Requirement: Mobile Match Result
When a match ends on mobile, in any mode, the app SHALL show the exact final board with its winning line, who won, the boards won by each player, how it ended and its duration when known. A draw SHALL NOT be described as a victory. The entrance SHALL be animated, with confetti only for a winner, and SHALL be skipped when the system reduces motion. The result SHALL offer Home and the final board at full size.

#### Scenario: Local game ends
- **GIVEN** a local game on mobile
- **WHEN** a player wins
- **THEN** the result names the winner, Rematch starts a new game with the same names and settings, and Other players goes back to the names

#### Scenario: Reduced motion
- **GIVEN** a phone with reduced motion
- **WHEN** a match ends
- **THEN** the whole result is there at once, without confetti

#### Scenario: Small phone
- **GIVEN** a 360 by 568 screen
- **WHEN** a rated match ends
- **THEN** the result and its actions fit without scrolling

### Requirement: Mobile Online Result Persistence
When an online match finishes on mobile, the app SHALL save it to local history and SHALL also save it to the cloud when the user is authenticated and the match was not recorded by the server.

#### Scenario: Server-authoritative match
- **WHEN** a match recorded by the server finishes
- **THEN** it is saved locally only, since the server already holds the cloud record.

#### Scenario: Rematch
- **WHEN** a rematch finishes
- **THEN** it is saved as a match of its own, with the side the player had in it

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

## ADDED Requirements
### Requirement: Mobile Automatic Match Saving
The mobile app SHALL save every finished local game and every game against a bot by itself, once: to the account when signed in, otherwise on the phone. When saving fails it SHALL say so and offer to try again and, for an account, to keep the match on the phone.

#### Scenario: Cloud save fails
- **GIVEN** a signed-in player without a connection
- **WHEN** a local game ends
- **THEN** the result says the match was not saved, and a retry stores it once under the same id

### Requirement: Mobile New Opponent
The result of an online match on mobile SHALL offer a new opponent, which leaves the match and searches with the same time as a quick match does.

#### Scenario: Asking for somebody else
- **GIVEN** a finished online match of 5 minutes
- **WHEN** the player taps New opponent
- **THEN** the app leaves the room and looks for a public room of 5 minutes, or opens one
