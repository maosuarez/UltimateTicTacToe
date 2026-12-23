# Multiplayer & Network Transport Specification

## Purpose
Defines the real-time multiplayer architecture, room coordination, WebSocket transport protocol, and state synchronization mechanisms.

## Requirements

### Requirement: Pluggable Transport Abstraction
Multiplayer networking SHALL adhere to the `IGameTransport` interface, allowing interchangeable implementations (`LocalTransport` for local play, `WebSocketTransport` for online play). Online play SHALL use an MQTT broker over secure WebSocket as the relay, with one topic per room shared by desktop, web and mobile.

#### Scenario: Connecting to a match room
- **GIVEN** a room code
- **WHEN** `transport.connect(roomId)` is invoked
- **THEN** an MQTT-over-WebSocket connection to the relay broker is established and subscribed to the room's topic, emitting lifecycle events (`game_start`, `move`, `chat`, `game_end`).

### Requirement: State Synchronization & Integrity Verification
Every remote move payload SHALL include the move coordinates along with a SHA-256 state hash of the resulting board. If state hashes diverge between peers, the match initiates a state resynchronization request.

#### Scenario: Opponent disconnection and grace window
- **GIVEN** a player disconnects during an active online match
- **WHEN** connection drops
- **THEN** a 60-second reconnection timer is started.
- **AND** the active game clock is paused until reconnection or timeout forfeit occurs.

### Requirement: Unique Player Identity in Room Membership
Each client SHALL generate a unique player id when creating or joining a room, distinct from its display name, and SHALL include that id in every room-membership and readiness message it sends (`host_joined`, `player_joined`, `ready`). All room-membership state — the roster list, self-identification ("which entry is me"), and per-player readiness — SHALL be looked up and updated by this unique id, never by display name.

#### Scenario: Two players share the same display name
- **GIVEN** two players both join a room using the same display name (e.g. the default "Player")
- **WHEN** one of them marks themselves ready
- **THEN** only that player's roster entry transitions to ready, and the other player's entry remains unchanged.

#### Scenario: Self-identification with a duplicate name
- **GIVEN** a room where two players share a display name
- **WHEN** a client determines which roster entry represents itself
- **THEN** it resolves to its own unique player id's entry, not the first entry matching its display name.

#### Scenario: Roster rendering with duplicate names
- **GIVEN** a room roster containing two players with the same display name
- **WHEN** the roster is rendered
- **THEN** each player's entry is distinguished by its unique player id (not its name) wherever a stable per-player key is required.

### Requirement: Server-Authoritative Game Clock
Match clocks in online multiplayer SHALL be calculated and verified against authoritative server timestamps. The active player's remaining time bank SHALL be deducted based on the exact elapsed server time between the turn start timestamp and the move reception timestamp. Client-side clock intervals are strictly presentational; client pausing, background tab throttling, or local clock manipulation SHALL NOT affect the authoritative time bank.

#### Scenario: Client tab backgrounded or throttled
- **GIVEN** an active online match where Player 'X' has 180 seconds remaining
- **WHEN** Player 'X' backgrounds or minimizes their browser tab for 20 seconds before submitting a move
- **THEN** the server computes the elapsed time from server timestamps and records Player 'X' remaining time as 160 seconds, rejecting any client-claimed duration.

#### Scenario: Clock flag fall / timeout defeat
- **GIVEN** an active online match where the active player's remaining server time reaches 0 seconds
- **WHEN** the server clock expires or a move is received after the deadline
- **THEN** the match outcome SHALL immediately transition to timeout defeat for the active player, awarding victory to the opponent.

### Requirement: Atomic Move Transmission and Sequencing
Every online move payload SHALL include an authoritative match ID, monotonically increasing `moveNumber`, client player ID, and move coordinates `(sb, cell)`. The backend SHALL process moves atomically, rejecting any out-of-order, duplicate, or stale move submissions.

#### Scenario: Network packet duplication or race condition
- **GIVEN** an online match at move number 7 with Player 'X' to move
- **WHEN** two identical move packets for move number 7 arrive due to network retry or rapid double-clicking
- **THEN** the first valid packet is committed atomically to the match state and the duplicate packet is safely ignored with no state corruption.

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

### Requirement: Cross-Device Session Reconnection & Match Resume
When an authenticated player connects, refreshes the client, or signs in from another device while having an unfinished online match, the application SHALL query for active match sessions, restore the live board state, reconstruct move history, sync the authoritative clock bank, and reconnect the transport to the match room.

#### Scenario: Player refreshes browser tab mid-game
- **GIVEN** an active online game in progress
- **WHEN** the player refreshes the page or navigates away and returns to `/play`
- **THEN** the active match session is detected, the board state and clock are reconstructed without starting a new empty game, and the player resumes play seamlessly.

#### Scenario: Player switches to another device under the same account
- **GIVEN** an ongoing ranked online match played by an authenticated user on Desktop
- **WHEN** the same user opens the Web app and navigates to the game screen
- **THEN** the system prompts or auto-attaches to the active match, transferring active gameplay to the new device session.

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

### Requirement: Truthful Room Connection Status
The web lobby SHALL show the actual state of the room connection: connecting, online, reconnecting or failed. It SHALL show the online state only while the transport is connected, and SHALL disable ready, start and chat actions otherwise.

#### Scenario: Connection fails
- **GIVEN** a player creates a room and the transport cannot connect
- **WHEN** the attempt fails
- **THEN** the lobby shows a failed state with the reason, a retry action and a leave action, and does not show the online state

#### Scenario: Retry succeeds
- **GIVEN** a lobby in the failed state
- **WHEN** the player retries and the transport connects
- **THEN** the lobby becomes online with the same room code and without duplicated players

#### Scenario: Connection drops while waiting
- **GIVEN** an online lobby
- **WHEN** the transport disconnects
- **THEN** the lobby shows the reconnecting state until the connection returns

### Requirement: Unanswered Join Attempt
A client that joins a room SHALL receive a reply from the host within 10 seconds; otherwise it SHALL tell the player that the room was not found or the host is away, and SHALL offer to retry or to go back.

#### Scenario: Unknown room code
- **GIVEN** no host is present in the room the player entered
- **WHEN** 10 seconds pass without a reply
- **THEN** the player sees the not-found message with retry and back actions

#### Scenario: Host answers late
- **GIVEN** the not-found message is displayed
- **WHEN** the player retries and the host replies
- **THEN** the player enters the lobby normally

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

### Requirement: Scoped Broker Credentials
Clients SHALL connect to the multiplayer broker with a short-lived credential issued by the server to a signed-in or guest user. The credential SHALL allow access only to the requested room or match. No shared or permanent broker credential SHALL be delivered to clients.

#### Scenario: Request without a session
- **GIVEN** a visitor without a valid session
- **WHEN** they request a broker credential
- **THEN** the request is rejected and no credential is returned

#### Scenario: Access to another room
- **GIVEN** a player with a credential for one room
- **WHEN** they try to subscribe or publish in another room
- **THEN** the broker denies it

#### Scenario: Match of other players
- **GIVEN** a user who is not a participant in an active match
- **WHEN** they request a credential for that match
- **THEN** the request is rejected

### Requirement: Uninterrupted Credential Renewal
Clients SHALL renew their credential before it expires and when they change from a room to its match, without losing moves or chat messages.

#### Scenario: Long match
- **GIVEN** a match that lasts longer than one credential
- **WHEN** the credential is renewed
- **THEN** play continues and no move is lost or applied twice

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

### Requirement: Chat Without Free Text
Desktop, web and mobile SHALL let players chat only with a fixed, shared list of phrases and stickers. A chat message SHALL carry the code of one of them and no text. Receiving clients SHALL drop any message whose code is not on the list, SHALL show the message in the reader's language, and SHALL name its sender as the room does, not as the message says. A player SHALL wait 3 seconds between two messages and SHALL be able to mute the rival for the rest of the room.

#### Scenario: Sending a phrase
- **GIVEN** two connected players using different languages
- **WHEN** one of them sends "Buena jugada"
- **THEN** the other one reads "Nice move"

#### Scenario: Message with free text
- **GIVEN** a rival with an older or modified client
- **WHEN** a chat message arrives with text or with an unknown code
- **THEN** nothing is shown

#### Scenario: Muted rival
- **GIVEN** a player who muted the rival
- **WHEN** the rival sends a message
- **THEN** it is not shown, and the match continues as usual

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

### Requirement: Match From a Friend Challenge
The mobile, web and desktop apps SHALL let a player challenge an online friend to 3, 5 or 10 minutes per side without increment. The match SHALL be rated, played in a private room, and start by itself when the friend joins. The app SHALL send the challenge only once its room is connected, show that it waits and until when, and let the player cancel. An incoming challenge SHALL be shown on any screen while the app is open, except during a match or inside another room.

#### Scenario: Friend accepts
- **GIVEN** a player waiting for a friend they challenged
- **WHEN** the friend accepts, from any of the three apps
- **THEN** both enter the match without a lobby or a code

#### Scenario: Friend declines
- **WHEN** the friend chooses "Not now"
- **THEN** the player is told at once and can go back to their friends

#### Scenario: No answer
- **WHEN** 60 seconds pass without an answer
- **THEN** the card disappears for the friend and the player is told there was no answer

#### Scenario: Two devices
- **GIVEN** a friend with the app open in two devices
- **WHEN** they answer in one
- **THEN** the card disappears from the other

#### Scenario: During a match
- **GIVEN** a player in the middle of a match
- **WHEN** a friend challenges them
- **THEN** the match is not interrupted
