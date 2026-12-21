# Spec Delta

## ADDED Requirements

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
