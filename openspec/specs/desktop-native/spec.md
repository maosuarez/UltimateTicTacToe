# Desktop Native (Tauri v2 & Rust Core) Specification

## Purpose
Defines the native backend layer running under Tauri v2, including IPC command contracts, SQLite local persistence, and the Python developer agent runner.

## Requirements

### Requirement: Tauri IPC Command Architecture
All Rust functions exposed to the web frontend SHALL be declared as Tauri commands returning `Result<T, AppError>`. No command may panic or call `unwrap()` in production.

#### Scenario: Frontend invokes Rust command
- **GIVEN** the frontend calls `invoke('request_move', { sessionId, gameState, deadlineMs })`
- **WHEN** the command executes in Rust
- **THEN** it executes asynchronously on worker threads, enforcing timeouts and returning a typed JSON payload or a serialized `AppError`.

### Requirement: Python Agent Subprocess Execution
The native backend SHALL support discovering, spawning, and managing external Python agent scripts located in `~/.tricki/agents/`. Python agents run as ordinary subprocesses with the permissions of the current user; they are NOT sandboxed and the product SHALL NOT describe them as isolated. Python agent code SHALL be local-only: the application SHALL NOT upload, download, share or automatically execute Python agent files obtained from other users. Before the first Python agent session, the user SHALL acknowledge a warning that the agent runs with their permissions.

#### Scenario: Running an AI agent session
- **GIVEN** a valid `.py` agent implementing `Agent.mount()` and `Agent.act(game_state)` and the user has acknowledged the trust warning
- **WHEN** `start_python_agent_session` is invoked
- **THEN** Rust spawns a Python subprocess communicating over standard I/O (stdin/stdout) with JSON lines.
- **AND** a strict 5-second per-move timeout is enforced before returning a timeout error or forfeit.

#### Scenario: First use requires acknowledgement
- **GIVEN** the user has never acknowledged the Python agent trust warning
- **WHEN** they start a game against a Python agent
- **THEN** the warning is shown, and no process is spawned unless they accept

#### Scenario: Python agents are never shared
- **GIVEN** any online feature (tournaments, model registry, profile)
- **WHEN** it handles models
- **THEN** it never transfers `.py` agent code between users

### Requirement: Embedded SQLite Storage
Local match records, moves, and offline statistics SHALL be stored in an embedded SQLite database managed by the Rust core.

#### Scenario: Offline game completion
- **GIVEN** a finished local or vs-AI match
- **WHEN** the match concludes
- **THEN** `matches` and `moves` tables in SQLite are populated atomically, ensuring replayability without internet connectivity.

### Requirement: Desktop Language Persistence
The native backend SHALL provide an IPC command or rely on Tauri's store plugin to persist and retrieve the user's selected language preference locally.

#### Scenario: Saving language preference on desktop
- **GIVEN** the user selects a new language in the desktop app
- **WHEN** the preference is saved
- **THEN** it persists locally via Tauri storage or SQLite so that the preference is retained on subsequent launches.

### Requirement: Automated Startup Update Check and Discovery
The desktop application SHALL perform an asynchronous, non-blocking check for new software releases upon application launch without impeding user navigation or local gameplay.

#### Scenario: Application startup with a newer version available
- **GIVEN** the desktop application has initialized its root view
- **AND** a newer version exists on the update manifest endpoint
- **WHEN** the startup update verification routine completes
- **THEN** the system marks an update as available, storing the new version identifier and release changelog notes in memory.

#### Scenario: Application startup when running the latest version
- **GIVEN** the desktop application has initialized its root view
- **AND** the installed application version matches or exceeds the latest published version
- **WHEN** the startup update verification routine completes
- **THEN** the system marks the update state as up-to-date and suppresses any update alerts or banners.

#### Scenario: Application startup without network connectivity
- **GIVEN** the desktop application initializes without an active internet connection or the manifest endpoint is unreachable
- **WHEN** the startup update verification fails
- **THEN** the application suppresses intrusive error alerts, continues standard offline operation, and records the failure silently in local diagnostic logs.

### Requirement: Startup Update Notification Banner and Changelog Presentation
When an update is detected upon startup, the system SHALL display a prominent, non-modal banner at the top of the interface notifying the user that an update is available and recommending installation for optimal performance, along with a concise description of what changed in the version.

#### Scenario: Displaying update banner with release changelog
- **GIVEN** an update is confirmed available on startup
- **WHEN** the root layout renders the main screen
- **THEN** a banner is presented stating that a new version is available to ensure optimal performance
- **AND** the banner displays the new version tag alongside a concise summary of changes extracted from the release notes
- **AND** the banner provides an action to execute the update and an option to dismiss the banner for the current session.

#### Scenario: Dismissing update banner for current session
- **GIVEN** the update banner is visible on screen
- **WHEN** the user selects the dismiss action
- **THEN** the banner is hidden for the remainder of the session without blocking access to Settings > Application where the update remains accessible.

### Requirement: Frictionless One-Click Desktop Update and Relaunch
The desktop application SHALL provide a single-click update flow from the banner that downloads the signed binary payload, reflects download progress visually, installs the update in-place, and restarts the application automatically.

#### Scenario: User initiates one-click update from banner
- **GIVEN** the update banner is displayed with an available update
- **WHEN** the user clicks the update action
- **THEN** the application transitions the banner into a downloading state displaying real-time percentage progress
- **AND** upon successful download and installation verification, the application automatically relaunches into the newly installed version.

#### Scenario: Handling update download failure
- **GIVEN** the user initiated an update download
- **WHEN** the download or signature verification encounters an error
- **THEN** the banner transitions to an error state with a descriptive message and an option to retry or check Settings.

### Requirement: Python Agent IPC Contract
The Python agent commands SHALL use camelCase field names at the Tauri IPC boundary (including nested fields of `gameState` and of the returned move) and snake_case field names on the stdin/stdout wire to the Python process, as documented in `docs/agent-interface.md`. The Rust backend SHALL model the two shapes as distinct types with an explicit conversion. The IPC shape SHALL be pinned by shared fixtures in `test-vectors/ipc/` that both the Rust and the TypeScript contract suites read.

#### Scenario: Frontend payload is accepted
- **GIVEN** a game state encoded by `useAgentGame` as `{ board, activeSubboard, player, validMoves }`
- **WHEN** the frontend invokes `python_agent_make_move` with it
- **THEN** the command deserializes the payload without error and forwards it to the agent session

#### Scenario: Python receives the documented wire format
- **GIVEN** an IPC payload with `activeSubboard` `[1, 2]` and two `validMoves`
- **WHEN** Rust writes the request line to the Python process
- **THEN** the JSON line contains the keys `board`, `active_subboard`, `player` and `valid_moves`, and no camelCase key

#### Scenario: Frontend receives the move
- **GIVEN** the Python agent answers `{"move": [4, 7]}`
- **WHEN** the command returns to the frontend
- **THEN** the result is `{ "macroRow": 4, "macroCol": 7 }`

#### Scenario: Contract drift breaks CI
- **GIVEN** the shared fixture `test-vectors/ipc/python_agent_make_move.args.json`
- **WHEN** a field of the Rust IPC type or of the TypeScript type is renamed
- **THEN** the Rust or TypeScript contract suite fails

### Requirement: Python Agent Error Reporting
The Python agent runner SHALL report failures as a typed, serializable error with a `kind` of `timeout`, `crashed`, `agentException`, `invalidResponse`, `sessionTerminated` or `spawnFailed`, a human-readable `message`, and, when available, the tail of the agent's stderr. The runner SHALL capture the agent's stderr and SHALL keep the protocol channel separate from the agent's own standard output.

#### Scenario: Exception inside act()
- **GIVEN** a running agent whose `act()` raises `ValueError("boom")`
- **WHEN** a move is requested
- **THEN** the command fails with kind `agentException`, the message contains `ValueError: boom`, the traceback is included, and the agent process stays alive

#### Scenario: Debug print in user code
- **GIVEN** an agent whose `act()` calls `print("debug")` and then returns a legal move
- **WHEN** a move is requested
- **THEN** the command returns that move and `debug` appears only in the captured stderr

#### Scenario: Agent process exits
- **GIVEN** an agent whose `act()` calls `sys.exit(1)`
- **WHEN** a move is requested
- **THEN** the command fails with kind `crashed`, not `timeout`

### Requirement: Python Agent Session Termination
When an agent exceeds the 5-second move limit or its process exits, the runner SHALL kill the process and mark the session terminated. Every later request on that session SHALL fail immediately with kind `sessionTerminated`, carrying the original cause, until the session is ended. A timeout SHALL forfeit the game for the agent.

#### Scenario: Timeout
- **GIVEN** an agent whose `act()` sleeps 6 seconds
- **WHEN** a move is requested
- **THEN** the command fails with kind `timeout` after about 5 seconds and the process is killed

#### Scenario: Request after timeout
- **GIVEN** a session that has timed out
- **WHEN** another move is requested on it
- **THEN** the command fails immediately with kind `sessionTerminated` and does not write to the dead process

### Requirement: Python Agent Move Validation
The runner SHALL validate every move returned by a Python agent before returning it: both coordinates SHALL be integers within `0..=8` without lossy conversion, and the move SHALL be a member of the `valid_moves` sent in the same request. Any other answer SHALL fail with kind `invalidResponse`, naming the offending value.

#### Scenario: Out-of-range coordinate
- **GIVEN** an agent that answers `{"move": [300, 0]}`
- **WHEN** the runner parses the answer
- **THEN** the command fails with kind `invalidResponse` mentioning `300`, and no move is returned

#### Scenario: Non-integer coordinate
- **GIVEN** an agent that answers `{"move": [1.5, 0]}`
- **WHEN** the runner parses the answer
- **THEN** the command fails with kind `invalidResponse`

#### Scenario: In-range but illegal move
- **GIVEN** `valid_moves` is `[[0, 0], [0, 1]]` and the agent answers `[4, 4]`
- **WHEN** the runner validates the answer
- **THEN** the command fails with kind `invalidResponse` mentioning "illegal move [4, 4]"

#### Scenario: Legal move
- **GIVEN** `valid_moves` contains `[0, 1]` and the agent answers `[0, 1]`
- **WHEN** the runner validates the answer
- **THEN** the command returns `{ macroRow: 0, macroCol: 1 }`

### Requirement: Python Agent Filesystem Boundary
The native backend SHALL NOT read, execute or write files at paths supplied by the webview for Python agent operations. Agents SHALL be started by name and resolved inside `~/.tricki/agents/` after canonicalization; any name that resolves outside that directory SHALL be rejected. Importing an agent and saving the template SHALL use a path chosen by the user in a native dialog opened by the Rust side.

#### Scenario: Path traversal on start
- **GIVEN** the webview invokes `start_python_agent_session` with name `../../tmp/evil`
- **WHEN** Rust resolves the name
- **THEN** the command fails with a path error and no process is spawned

#### Scenario: Symlink escaping the agents directory
- **GIVEN** `~/.tricki/agents/link.py` is a symlink to a file outside the directory
- **WHEN** a session is started with name `link`
- **THEN** the command fails with a path error and no process is spawned

#### Scenario: Saving the template
- **GIVEN** the user clicks "Save template"
- **WHEN** Rust opens the native save dialog and the user picks a location
- **THEN** the template is written only to that location, and cancelling writes nothing

#### Scenario: Import would overwrite
- **GIVEN** `~/.tricki/agents/bot.py` exists
- **WHEN** the user imports another `bot.py`
- **THEN** the file is not overwritten unless the user confirms

### Requirement: Webview Content Security Policy
The desktop webview CSP SHALL NOT allow inline or evaluated scripts: `script-src` SHALL NOT contain `'unsafe-inline'` or `'unsafe-eval'`. The CSP SHALL set `object-src 'none'` and `base-uri 'self'`. CI SHALL fail if these constraints are violated.

#### Scenario: Injected inline script is blocked
- **GIVEN** an attacker-controlled string containing `<img src=x onerror="...">` reaches the DOM
- **WHEN** the webview parses it
- **THEN** the inline handler is not executed

#### Scenario: CI guards the policy
- **GIVEN** a commit adds `'unsafe-inline'` to `script-src` in `tauri.conf.json`
- **WHEN** CI runs
- **THEN** the check fails

### Requirement: Guest Sign-In From Settings
A guest on desktop SHALL be able to open the login page from Settings and to return without losing the guest session. No navigation action SHALL lead to an empty screen.

#### Scenario: Guest signs in
- **GIVEN** a guest on the Account section of Settings
- **WHEN** they press Sign In
- **THEN** the login page appears and they can sign in

#### Scenario: Guest cancels
- **GIVEN** a guest who opened the login page from Settings
- **WHEN** they cancel
- **THEN** they return to the app with the same guest name

### Requirement: Sign-Out Confirmation Everywhere
Every sign-out action on desktop SHALL ask for confirmation before the session ends.

#### Scenario: Signing out from Settings
- **GIVEN** a signed-in player on the Account section
- **WHEN** they press Sign Out
- **THEN** a confirmation appears, and cancelling keeps them signed in

### Requirement: Replay Entry Points
Every replay action on desktop SHALL open the match it belongs to. The result window SHALL open the game that has just finished from the moves in memory, without needing an account or a connection.

#### Scenario: Replay from the result window
- **GIVEN** a guest who has just finished a local game
- **WHEN** they press View Replay
- **THEN** the replay shows that game with all its moves

#### Scenario: Replay from Home
- **GIVEN** a recent match listed on Home
- **WHEN** the player presses its replay button
- **THEN** the replay of that match opens

### Requirement: Truthful Match and Lobby Status
The desktop match and lobby screens SHALL show only real information about the mode, connection and duration. The lobby SHALL distinguish connecting, connected and failed, and SHALL offer a retry after a failure.

#### Scenario: Online game
- **GIVEN** an online match on desktop
- **WHEN** the match panel is shown
- **THEN** it says that the game is online and shows the real connection state, without a latency figure

#### Scenario: Server unreachable
- **GIVEN** a player who creates a room while the multiplayer server cannot be reached
- **WHEN** the connection fails
- **THEN** the lobby shows the failure with a Retry action, and never says Online

### Requirement: Resignation Confirmation Setting
Desktop SHALL respect the "Confirm resignation" setting in local and AI games. Online games SHALL always ask for confirmation.

#### Scenario: Setting turned off
- **GIVEN** the setting is off and a local game is in progress
- **WHEN** the player presses Resign
- **THEN** the game ends without a confirmation

### Requirement: No Inactive Controls
The desktop application SHALL NOT show enabled controls that have no action, nor describe features that a screen does not have.

#### Scenario: Saved Replays
- **GIVEN** a player with saved replays
- **WHEN** they open Saved Replays
- **THEN** every enabled button performs its action

### Requirement: Readable Load Errors
When data cannot be loaded, desktop screens SHALL show a short message in the selected language and a retry action, and SHALL NOT show raw database text or placeholders without end.

#### Scenario: Ranking fails to load on Home
- **GIVEN** a request for the ranking that fails
- **WHEN** Home is shown
- **THEN** the ranking card shows a message and Retry

### Requirement: Desktop Keyboard Operation
Every interactive control on desktop outside the AI Builder canvas SHALL be reachable and usable with the keyboard, with visible focus and an exposed name, role and state. This includes the option cards, the settings and the game board.

#### Scenario: Creating a game with the keyboard
- **GIVEN** the Create screen
- **WHEN** the player uses only Tab, arrow keys and Enter
- **THEN** they can choose a mode and a time and start the game

#### Scenario: Playing with the keyboard
- **GIVEN** a local game in progress
- **WHEN** the player moves to an allowed empty cell and presses Enter
- **THEN** the move is played

### Requirement: Desktop Text Contrast
Text on desktop SHALL have a contrast ratio of at least 4.5:1, or 3:1 for large text, in both themes.

#### Scenario: Small grey text
- **GIVEN** captions on the sidebar and on cards
- **WHEN** the contrast is measured in either theme
- **THEN** it is at least 4.5:1

### Requirement: Complete Desktop Translation
All visible text on desktop SHALL follow the selected language, including statuses, errors, dates and dialogs. Services and stored data SHALL use language-neutral values that are translated when shown.

#### Scenario: Friends in English
- **GIVEN** the interface in English and a friend who is offline
- **WHEN** the Friends screen is shown
- **THEN** the status is shown in English

#### Scenario: AI opponent in history
- **GIVEN** a game against the hard AI stored while the interface was in Spanish
- **WHEN** the history is opened in English
- **THEN** the difficulty is shown in English
