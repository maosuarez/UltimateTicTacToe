## ADDED Requirements

### Requirement: Tournament Page Navigation
The Tournament page SHALL offer exactly two tabs: "Online Tournaments" and "Local Test Mode". The live view and final results of a local tournament SHALL render inside "Local Test Mode", replacing its setup while a run is in progress or finished, with an action to start a new local tournament.

#### Scenario: Running a local tournament
- **GIVEN** a user on "Local Test Mode" with 2 models selected and games-per-pairing 10
- **WHEN** the user starts the tournament
- **THEN** the same tab switches to the live view, and on completion shows the standings and replays, without any other tab appearing.

### Requirement: Series Length Configuration
The local tournament setup and the online "Create Tournament" dialog SHALL let the user choose the games per pairing (minimum 10, default 10), and SHALL show the resulting total number of games for the current number of entries. The create dialog SHALL also let the host set the absence timeout in minutes (default 5).

#### Scenario: Choosing a series length
- **GIVEN** the local setup with 4 models selected
- **WHEN** the user sets games per pairing to 20
- **THEN** the setup shows that 120 games will be played, and values below 10 cannot be submitted.

### Requirement: Tournament Host Console View
The online tournament panel SHALL include a per-participant progress section (see online-tournaments Host Console) and, for the host only, a "Run pending games of <participant>" button that is visible only while that participant is absent and has pending games.

#### Scenario: Takeover button visibility
- **GIVEN** the host viewing a participant who is not yet absent
- **WHEN** the console renders
- **THEN** the takeover button is not shown for that participant, and a hint states when it will become available.

### Requirement: Tournament View Info Panel
Each tournament (local run or online tournament) SHALL offer a "View info" panel with live charts of device CPU and RAM usage, engine metrics (time per move, games per minute, game duration per agent) and, for online tournaments, the same device metrics per participating device.

#### Scenario: Opening View info during an online tournament
- **GIVEN** a running online tournament with two devices playing
- **WHEN** a participant opens "View info"
- **THEN** CPU and RAM charts are shown for each device that published samples, and engine charts are shown per agent.

### Requirement: Spectator Replay Fallback
When no live move events are available for the pairing being watched, the spectator board SHALL show the most recently recorded game by replaying its stored move log, labelled as a replay.

#### Scenario: Live events unavailable
- **GIVEN** a tournament with one recorded game and no live bus events received
- **WHEN** the user opens the tournament panel
- **THEN** the board shows the final position of the recorded game, reachable move by move, with the label "Replay".
