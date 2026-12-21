# Spec Delta

## ADDED Requirements

### Requirement: Rated Choice for Private Rooms
The creator of a private room SHALL choose whether the match is rated or casual, with casual as the default. Public online rooms SHALL always be rated. The choice SHALL be fixed once an opponent joins, and SHALL be visible to both players in the lobby before the match starts and during the match.

#### Scenario: Creating a casual private room
- **GIVEN** a signed-in player creating a private room
- **WHEN** they do not change the rating choice
- **THEN** the room is casual and the summary says that it does not affect ratings

#### Scenario: Joining a rated private room
- **GIVEN** a private room created as rated
- **WHEN** another signed-in player joins with the code
- **THEN** the lobby shows both players that the match is rated before it starts

#### Scenario: Public room
- **GIVEN** a player creating a public online room
- **WHEN** they review the summary
- **THEN** it says the match is rated and offers no casual choice

#### Scenario: Player without an account
- **GIVEN** a private room created as rated
- **WHEN** a guest joins
- **THEN** the lobby tells both players that the match will not be rated

### Requirement: Rated Choice Compatibility
A client or server that receives no rated choice SHALL treat an online match between two accounts as rated, so that older versions can still play.

#### Scenario: Match hosted by an older version
- **GIVEN** a host whose version does not send the choice
- **WHEN** the match starts
- **THEN** the match is playable, and both the server and the updated client treat it as rated
