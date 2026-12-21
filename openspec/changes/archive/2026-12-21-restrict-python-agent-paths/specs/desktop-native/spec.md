# Spec Delta

## ADDED Requirements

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
