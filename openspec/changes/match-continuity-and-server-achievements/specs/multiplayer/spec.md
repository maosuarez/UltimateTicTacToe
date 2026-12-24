## MODIFIED Requirements

### Requirement: Cross-Device Session Reconnection & Match Resume
When an authenticated player connects, refreshes the client, or signs in from another device while having an unfinished online match, the application SHALL query for active match sessions, restore the live board state, reconstruct move history, sync the authoritative clock bank, and reconnect the transport to the match room. A match that was being played on the device SHALL open by itself; one from another device SHALL only be offered. Only one device SHALL play it at a time: the last one the player chose.

#### Scenario: Player refreshes browser tab mid-game
- **GIVEN** an active online game in progress
- **WHEN** the player refreshes the page or navigates away and returns to `/play`
- **THEN** the active match session is detected, the board state and clock are reconstructed without starting a new empty game, and the player resumes play seamlessly.

#### Scenario: Player switches to another device under the same account
- **GIVEN** an ongoing online match played by an authenticated user on the phone
- **WHEN** the same user opens the desktop, web or mobile app on another device
- **THEN** every screen says that there is a match in progress and against whom, with a button to continue it there
- **AND** after pressing it the match continues with its board, clock and side, and the first device leaves it without resigning and offers it back.

#### Scenario: Device that was asleep
- **GIVEN** a match that moved to the computer while the phone was locked
- **WHEN** the phone reconnects
- **THEN** it learns that the match is played elsewhere and leaves it.

### Requirement: Public Room Discovery and Time Control
Hosts SHALL choose a time control and MAY publish a room publicly; clients SHALL list waiting public rooms of other players live and join one with a single action.

#### Scenario: Joining a public room
- **WHEN** a player taps a waiting public room
- **THEN** they join it and the room leaves the waiting list once the match starts.

#### Scenario: Own room on another device
- **WHEN** a player opens the public rooms on a second device while waiting in one of their own
- **THEN** their room is not in the list.

## ADDED Requirements

### Requirement: No Match Against Oneself
A room SHALL NOT admit the account that opened it. The host SHALL refuse it and keep waiting, and the joiner SHALL be told that the room is theirs, also when the host runs an older version.

#### Scenario: Own code on another device
- **WHEN** a player enters the code of a room they opened on another device
- **THEN** no match starts, they are told that the room is theirs, and somebody else can still join it

### Requirement: One Match at a Time
While the account is in an online match on another device, the app SHALL NOT start any other match, local ones included, and SHALL offer to continue that one. It SHALL check on opening, on returning to the app, periodically, and before every online match. When the server refuses a new match because one of the players is already in another, both SHALL leave it with an explanation instead of playing it unrecorded.

#### Scenario: Starting a second match
- **GIVEN** a player in a match on the phone
- **WHEN** they press Create, Join, Quick match or challenge a friend on the computer
- **THEN** a dialog says against whom they are playing and offers to continue there

#### Scenario: Rival already playing
- **WHEN** the host starts a match and the server answers that one of the two is in another
- **THEN** both return to the room screen, which says so and offers to go back
