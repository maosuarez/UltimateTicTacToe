# Spec Delta

## ADDED Requirements

### Requirement: Server-Applied Time Increment
When an online match has an increment, the server SHALL add it to the mover's remaining time once for each accepted move, after deducting the elapsed time. Clients SHALL display the values returned by the server.

#### Scenario: Accepted move in a 5+3 match
- **GIVEN** a match with a 3 second increment where Player X has 300 seconds
- **WHEN** Player X's move is accepted 10 seconds after the turn started
- **THEN** Player X's remaining time is 293 seconds on the server and on both clients

#### Scenario: Stale or rejected move
- **GIVEN** a match with an increment
- **WHEN** the server ignores a duplicate move or rejects an invalid one
- **THEN** no increment is added

#### Scenario: Resumed match
- **GIVEN** an unfinished match with an increment
- **WHEN** a player reloads and resumes it
- **THEN** the same base time and increment remain in effect

### Requirement: Unlimited Online Match
An online match created without a time limit SHALL have no running clock. Clients SHALL show it as unlimited, and the server SHALL NOT end it or reject a move because of elapsed time.

#### Scenario: Long turn without a limit
- **GIVEN** an unlimited online match
- **WHEN** a player takes longer than any timed preset to move
- **THEN** the move is accepted and a timeout claim is rejected

#### Scenario: Resumed unlimited match
- **GIVEN** an unlimited online match
- **WHEN** a player reloads and resumes it
- **THEN** the clock is still shown as unlimited

### Requirement: Time Control Compatibility
Clients and the server SHALL treat a missing increment as zero, so that client versions that do not support increments can still play online.

#### Scenario: Match hosted by an older client
- **GIVEN** a host whose version does not send an increment
- **WHEN** the match starts
- **THEN** both players use a zero increment and the match is playable
