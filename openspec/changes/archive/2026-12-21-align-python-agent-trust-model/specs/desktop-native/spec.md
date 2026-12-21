# Spec Delta

## MODIFIED Requirements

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
