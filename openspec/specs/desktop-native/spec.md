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

