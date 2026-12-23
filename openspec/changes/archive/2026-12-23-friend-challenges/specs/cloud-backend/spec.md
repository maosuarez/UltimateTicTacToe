## ADDED Requirements
### Requirement: Friend Challenges
The system SHALL let a signed-in player challenge an accepted friend to a match, and only them. A challenge SHALL last 60 seconds and be answered once, by the friend. A player SHALL have at most one open challenge: a new one cancels the previous one. After a decline, the same friend SHALL NOT be challenged again for 60 seconds. Clients SHALL write challenges only through the server's functions, and only the two players SHALL be able to read one.

#### Scenario: Stranger
- **GIVEN** two players who are not accepted friends
- **WHEN** one of them challenges the other
- **THEN** the server refuses it

#### Scenario: Room code before accepting
- **GIVEN** a pending challenge
- **WHEN** the challenged friend reads it
- **THEN** they get who sent it and its time, but not the code of the room

#### Scenario: Late answer
- **GIVEN** a challenge sent more than 60 seconds ago
- **WHEN** the friend accepts it
- **THEN** the server refuses it

#### Scenario: Insisting after a decline
- **GIVEN** a friend who declined 30 seconds ago
- **WHEN** the same player challenges them again
- **THEN** the server refuses it and the player is told to wait
