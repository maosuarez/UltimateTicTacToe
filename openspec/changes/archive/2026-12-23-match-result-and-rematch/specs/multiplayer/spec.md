## ADDED Requirements
### Requirement: Online Rematch
After an online match, mobile, web and desktop SHALL let both players ask for a rematch in the same room. It SHALL start only when both have asked, as a new match with the same time control and rated choice, and with the sides changed. When both have an account it SHALL be recorded by the server as a match of its own.

#### Scenario: Both want it
- **GIVEN** a finished online match
- **WHEN** one player asks for a rematch and the other accepts
- **THEN** a new match starts for both on an empty board, and the player who had O plays X

#### Scenario: The rival asks first
- **GIVEN** a player looking at the result, or at the board behind it
- **WHEN** the rival asks for a rematch
- **THEN** the result says so and its action becomes Accept rematch

#### Scenario: The rival leaves
- **WHEN** the rival leaves the finished match
- **THEN** the player is told and can no longer ask for a rematch

#### Scenario: Nobody answers
- **GIVEN** a rival with an older version or without a connection
- **WHEN** a request waits 20 seconds
- **THEN** the player is told that the rival is not answering and can ask again

#### Scenario: A start nobody asked for
- **GIVEN** a player who has not asked for a rematch
- **WHEN** a message to start one arrives
- **THEN** it is ignored and the result stays

## MODIFIED Requirements
### Requirement: Synchronized Resignation Protocol
A player in an active match SHALL be able to explicitly resign at any point during the game. Resignation SHALL immediately update the authoritative match status to `resigned`, designate the conceding player as defeated and the opponent as winner, and broadcast a `player_resigned` event to all connected room participants. The event SHALL also be sent when the match is only relayed because one player has no account.

#### Scenario: Player resigns mid-match
- **GIVEN** an active online match between Player 'X' and Player 'O'
- **WHEN** Player 'O' clicks resign and confirms surrender
- **THEN** the server marks the match as finished with winner `'X'`, records the termination reason as `'resignation'`, and pushes the updated match outcome to both clients.

#### Scenario: Resigning against a guest
- **GIVEN** a relayed match with a guest
- **WHEN** either player resigns
- **THEN** the other one sees the victory at once
