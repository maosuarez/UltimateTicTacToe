# Online Tournaments Specification

## Purpose
Defines online multiplayer tournament orchestration, signed model registration, distributed client match execution, and realtime result bus aggregation across multi-device participants.

## Requirements

### Requirement: Online Tournament Room Lifecycle
The system SHALL allow authenticated users to create and manage online tournament rooms, configure participant caps (2 to 16 models), browse available tournaments in a public lobby, and join tournaments from desktop or web clients.

#### Scenario: Creating an online tournament
- **GIVEN** an authenticated user on the Tournament page
- **WHEN** the user creates a tournament with a title, max participant count, and public visibility
- **THEN** the tournament room is created in Supabase with status `registering` and appears in the available tournaments list.

#### Scenario: Joining an open tournament
- **GIVEN** an open tournament with available participant slots
- **WHEN** a user selects one of their registered models to enter
- **THEN** their participation is registered and other connected clients receive real-time roster updates.

### Requirement: Unique Signed Model Registration
Every model entered into an online tournament SHALL be assigned a tournament-scoped unique identifier and MUST be signed with the entrant's authenticated account (`signed_by` metadata, `model_hash`, and matching `user_id`). Each participant account SHALL be restricted to registering at most one model per tournament ("1 agent per person").

#### Scenario: Registering a model into a tournament
- **GIVEN** a user joining a tournament with a valid signed custom model
- **WHEN** registration is submitted
- **THEN** the server validates that the model hash exists in the model registry, belongs to the caller, and that the caller has not already registered an agent in this tournament before confirming the entry.

#### Scenario: Rejecting duplicate agent registration for same account
- **GIVEN** a user who already has a registered model in an active tournament
- **WHEN** they attempt to register a second model into the same tournament
- **THEN** the registration is rejected with a `DUPLICATE_PARTICIPANT` error and the second model is not admitted.

#### Scenario: Rejecting forged or unregistered model
- **GIVEN** a user attempts to enter a model hash that is not registered or was registered by a different account
- **WHEN** registration is processed
- **THEN** the system rejects the registration with an authorization error and does not add the model to the roster.

### Requirement: Distributed Round-Robin Match Execution and Result Bus
When an online tournament starts, its schedule SHALL be a round-robin of series: every unordered pair of entries plays N games, N being the tournament's games-per-pairing (minimum 10, default 10, fixed at creation), with the first player (X) alternating game by game. Each game SHALL be evaluated by the device of the participant who owns the X entry of that game, unless the host has taken over that participant's games (see Host Takeover of an Absent Participant's Games). Results SHALL be broadcast through the shared realtime bus and recorded per game. All game board rules, AST interpretations and move evaluations SHALL execute strictly on client devices; the cloud backend acts purely as a real-time message bus and state recorder, and SHALL NOT compute or simulate game moves. Standings and the champion SHALL be computed from the sum of all recorded games.

#### Scenario: Client computes its own games locally
- **GIVEN** an active online tournament with games-per-pairing 10 and entries A (owned by user 1) and B (owned by user 2)
- **WHEN** both devices have the tournament open
- **THEN** user 1's device plays the 5 games in which A is X, user 2's device plays the 5 games in which B is X, both entirely on their own device, streaming moves and outcomes to the realtime channel.

#### Scenario: Central result bus aggregation
- **GIVEN** games completing across distributed devices
- **WHEN** each game result is recorded
- **THEN** points are recalculated in the live standings as the sum over all recorded games, and the champion is declared once all N·n·(n−1)/2 scheduled games are recorded.

### Requirement: Host Console
The online tournament panel SHALL show the host, for every participant, the games assigned to that participant's device with their state (pending, running, done), the account that executed each done game, its result, and the participant's last activity time. Every participant SHALL see the same per-participant progress in read-only form.

#### Scenario: Host reviews participant progress
- **GIVEN** a running tournament in which user 2 has recorded 3 of their 5 assigned games and is currently playing a fourth
- **WHEN** the host opens the tournament panel
- **THEN** user 2's section shows 3 games done (each with executor and result), 1 running and 1 pending, and the time of user 2's latest activity.

### Requirement: Host Takeover of an Absent Participant's Games
The host SHALL set an absence timeout X, in whole minutes (1 to 1440, default 5), when creating an online tournament. A participant SHALL be considered absent once X minutes have passed since their latest activity, where activity is the tournament start or the participant's latest recorded game as reporter. For an absent participant with pending games, the host console SHALL offer a manual action "Run pending games of <participant>". When the host triggers it, the host's device SHALL play all pending games of that participant, including games in which the host's own entry plays, and report them with the host as reporter. The backend SHALL reject a host report for another participant's game while that participant is not absent. No takeover SHALL happen automatically.

#### Scenario: Takeover offered only after the timeout
- **GIVEN** a tournament with absence timeout 5 minutes in which user 2 has pending games and last activity 3 minutes ago
- **WHEN** the host opens the console
- **THEN** no takeover action is offered for user 2, and a host report of one of user 2's games is rejected by the backend.

#### Scenario: Host runs an absent participant's games
- **GIVEN** the same tournament 6 minutes after user 2's last activity, with 5 pending games of user 2, one of them against the host's own entry
- **WHEN** the host triggers "Run pending games of user 2"
- **THEN** the host's device plays all 5 games locally, each is recorded with the host as reporter, and the console shows them as done by the host.

#### Scenario: Absent participant returns
- **GIVEN** the host is running user 2's pending games
- **WHEN** user 2 reopens the tournament
- **THEN** user 2's device plays only the games of theirs that are still unrecorded and not being played by another device, and no game is recorded twice.

### Requirement: Local Offline Tournament Fallback
The tournament system SHALL retain a local tournament mode allowing players to test multiple local models on a single device without network connectivity.

#### Scenario: Running local test tournament
- **GIVEN** a user selecting local test mode
- **WHEN** 2 to 20 local models are selected and started
- **THEN** the tournament runs completely offline using the native engine without querying or posting to the cloud backend.

### Requirement: Peer Verification of Reported Games
Every game result reported in an online tournament SHALL include its seed, budget semantics version and a hash of its move list. The device of the participant owning the other entry SHALL independently replay the game from the same inputs and submit its own hash. A game SHALL be `verified` when both hashes match, `disputed` when they differ, and `unverifiable` when a move was cut by the safety timeout. Disputed games SHALL NOT count in standings until resolved by the host.

#### Scenario: Honest game
- **GIVEN** a game reported by the X owner's device
- **WHEN** the O owner's device replays it and submits the same hash
- **THEN** the game is marked `verified` and counts in standings

#### Scenario: Tampered result
- **GIVEN** a modified client reports a win that its moves do not produce
- **WHEN** the opponent's device replays the game
- **THEN** the hashes differ, the game is `disputed` and excluded from standings

### Requirement: Verification When the Opponent Is Absent
A participant's absence SHALL NOT change the result of a game. When the participant who must verify a reported game stays absent past the tournament's absence timeout, the host's device SHALL be allowed to verify it. If the host reported that game, another connected participant SHALL be allowed to verify it instead. No account SHALL verify a game it reported. If nobody can verify it, the reported result SHALL count in the standings as `unverified`, with a badge, and MAY still be verified later.

#### Scenario: Host verifies for an absent opponent
- **GIVEN** an absence timeout of 5 minutes and a game reported by user 1 that user 2 must verify
- **WHEN** user 2 has been absent for more than 5 minutes and the host's device replays the game with a matching hash
- **THEN** the game is marked `verified` and the result the agents played counts, even if user 2's agent won

#### Scenario: Host ran the absent participant's game
- **GIVEN** the host took over a pending game of absent user 1 against user 2
- **WHEN** user 2's device replays it with a matching hash
- **THEN** the game is marked `verified`, and user 1 does not lose any game for being absent

#### Scenario: Nobody else can verify
- **GIVEN** a game reported by the host whose opponent is absent, with no other participant connected
- **WHEN** the absence timeout ends
- **THEN** the reported result counts in the standings with an "unverified" badge

#### Scenario: Reporter tries to verify their own game
- **GIVEN** a game reported by user 1
- **WHEN** user 1 submits a verification for it
- **THEN** the backend rejects it
