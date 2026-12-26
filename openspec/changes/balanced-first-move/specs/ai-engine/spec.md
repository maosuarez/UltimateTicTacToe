## ADDED Requirements

### Requirement: Drawn First Player Against Bots
In every game against a bot, rematches included, the app SHALL draw whether the person or the bot is X and moves first. The draw SHALL be even when the person has opened as often as not, SHALL favour the side they have had less, and SHALL never let either total get more than three games ahead. The game SHALL be stored with the account on the side it played.

#### Scenario: The bot opens
- **GIVEN** a game against a bot where the person drew O
- **WHEN** the game starts
- **THEN** the bot plays the first move and the person answers

#### Scenario: Many games
- **WHEN** a person plays many games against bots
- **THEN** they open about half of them, in no fixed order

#### Scenario: Winning as O
- **GIVEN** a signed-in person who drew O
- **WHEN** they win
- **THEN** History shows a victory and it counts in their statistics
