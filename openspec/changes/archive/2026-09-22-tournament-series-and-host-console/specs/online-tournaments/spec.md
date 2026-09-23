## MODIFIED Requirements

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

## ADDED Requirements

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
