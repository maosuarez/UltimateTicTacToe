# Spec Delta

## ADDED Requirements

### Requirement: Mobile Participation in Server-Authoritative Matches
Mobile clients SHALL take part in the same server-authoritative online match flow as desktop and web: the authoritative clock, move sequencing, resignation, timeout claims and abandonment forfeits, using the same message and RPC contracts.

#### Scenario: Mobile player resigns
- **WHEN** a mobile player confirms resignation in a server-authoritative match
- **THEN** the server records the defeat and the opponent receives the resignation outcome.

#### Scenario: Mobile opponent disconnects
- **WHEN** a mobile opponent stays absent for 30 seconds during an authoritative match
- **THEN** the remaining player claims an abandonment forfeit and the match ends with that reason.

#### Scenario: Match against a guest
- **WHEN** either player has no account
- **THEN** the match is peer-relay only, resignation resolves locally and no server record is created.

### Requirement: Public Room Discovery and Time Control
Hosts SHALL choose a time control and MAY publish a room publicly; clients SHALL list waiting public rooms live and join one with a single action.

#### Scenario: Joining a public room
- **WHEN** a player taps a waiting public room
- **THEN** they join it and the room leaves the waiting list once the match starts.

### Requirement: Match Result with Termination Reason
When an online match ends, each client SHALL show the winner and the reason (normal win, draw, resignation, timeout or abandonment).

#### Scenario: Timeout loss
- **WHEN** a player's clock reaches zero and the server confirms it
- **THEN** both clients show the opponent as winner with reason timeout.
