## REMOVED Requirements

### Requirement: Event-Driven Achievements Bus
**Reason**: Clients awarded achievements to themselves, and in practice none did.
**Migration**: See "Server-Awarded Achievements". Clients read `user_achievements` and announce what is new.

## ADDED Requirements

### Requirement: Server-Awarded Achievements
The server SHALL evaluate the achievements of both registered players when a match or its moves are stored, from the stored match, its moves and the player's previous matches, and SHALL be the only one able to insert into `user_achievements`. Local matches and guests SHALL NOT count. Evaluating a match again SHALL NOT change what was awarded, and a failure SHALL NOT prevent the match from being stored.

#### Scenario: First win on any app
- **WHEN** a match won by a registered player is stored
- **THEN** `first_blood` is awarded with the date of the match, whichever app it was played on

#### Scenario: Win by resignation
- **WHEN** a player wins in fewer than 30 moves because the rival resigned
- **THEN** it counts as a win, but not for the achievements about winning on the board

#### Scenario: Client awarding itself
- **WHEN** a client tries to insert into `user_achievements`
- **THEN** the insertion is rejected

#### Scenario: Announcing
- **WHEN** a match is stored and the account has achievements it did not have before
- **THEN** the app shows which ones; those already owned when signing in are never announced

### Requirement: Private Time Zone
Clients SHALL report the device's time zone for the achievements about the hour of play and the rivals' countries. The server SHALL NOT let any client read it, and the privacy policy SHALL mention it.

#### Scenario: Early match
- **GIVEN** a player whose time zone is America/Bogota
- **WHEN** they play a match started at 10:30 UTC
- **THEN** it counts as played at 5:30 in the morning

### Requirement: Match Moves Insertion Authorization
A client SHALL only insert moves into a match it took part in and that the server did not record itself.

#### Scenario: Moves of somebody else's match
- **WHEN** a client inserts moves into a match it did not play
- **THEN** the insertion is rejected

### Requirement: Settlement of Abandoned Matches
When a player starts a match, opens a room or asks for the active match, the server SHALL first finish as a loss for the player to move those matches whose clock ran out more than 30 seconds ago, or that have no clock and no move in 24 hours.

#### Scenario: Both players left
- **GIVEN** a timed match that both players closed
- **WHEN** one of them opens the app after the clock of the player to move ran out
- **THEN** the match is stored as decided on time and the player can start another one

### Requirement: No Rooms While Playing
The server SHALL reject a room whose host is in an active match, and SHALL delete the waiting rooms of both players when their match starts.

#### Scenario: Room left open on another device
- **GIVEN** a player waiting in a public room on the computer
- **WHEN** they start a match on the phone
- **THEN** the room leaves the public list

## MODIFIED Requirements

### Requirement: Active Match Discovery & Multi-Session Recovery
Supabase database queries and RPCs SHALL support real-time lookup of ongoing matches for any authenticated user (`get_active_match`). When an active match exists, the response SHALL contain the full reconstructed board state, active sub-board, move count, remaining time banks for both players, and server clock reference. A player SHALL have at most one.

#### Scenario: Active match discovery on session restore
- **GIVEN** an authenticated user who is currently registered in an active online match
- **WHEN** the user opens the application on any authorized client
- **THEN** `get_active_match` returns the active match metadata and state, enabling game re-attachment.

#### Scenario: No active match present
- **GIVEN** an authenticated user with no active matches
- **WHEN** `get_active_match` executes
- **THEN** the query returns `null`, permitting standard matchmaking and lobby entry.
