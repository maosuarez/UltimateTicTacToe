# Spec Delta

## ADDED Requirements

### Requirement: Rating Change in the Match Result
After a rated match, the result window SHALL show the rating change stored by the server and the player's new rating. While the value is loading it SHALL NOT show an estimate. Screens shown before a match SHALL NOT promise a fixed number of points.

#### Scenario: Rated win
- **GIVEN** a player who gained 24 points and is now at 1024
- **WHEN** the result window shows the stored result
- **THEN** it shows +24 and 1024

#### Scenario: Unrated match
- **GIVEN** a match that does not affect ratings
- **WHEN** the result window opens
- **THEN** it says the match was not rated and shows no change
