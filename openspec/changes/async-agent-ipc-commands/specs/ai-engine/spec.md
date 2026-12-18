# Spec Delta

## MODIFIED Requirements

### Requirement: Asynchronous Non-Blocking Execution
All AI calculations, including both hardcoded algorithms and dynamically generated custom models, in the desktop app SHALL run within Rust worker threads (`tokio::task::spawn_blocking`) to ensure the frontend main thread maintains a constant 60 FPS without input stutter. Every Tauri command that computes or waits for an agent move — `request_move`, `execute_ast_turn`, `start_custom_model_session`, `start_python_agent_session` and `python_agent_make_move` — SHALL be declared `async`. No command SHALL hold a lock shared by several agent sessions while waiting for a move; waiting SHALL happen under a per-session lock only.

#### Scenario: AI Response Timing
- **GIVEN** an AI turn begins
- **WHEN** calculation completes in less than 200ms
- **THEN** an artificial delay of 200ms is applied to provide natural pacing before returning the move in a single-player game, but NO delay is applied when running in headless tournament mode.

#### Scenario: Heavy model does not freeze the window
- **GIVEN** a custom model that uses its full 5-second budget
- **WHEN** it is computing a move
- **THEN** the window keeps responding to input and rendering

#### Scenario: Slow Python session does not block others
- **GIVEN** two active Python agent sessions, one of which is sleeping inside `act()`
- **WHEN** a move is requested from the other session
- **THEN** that move is returned without waiting for the sleeping agent

#### Scenario: Ending a busy session
- **GIVEN** a Python session with a move request in flight
- **WHEN** `end_python_agent_session` is invoked
- **THEN** it returns promptly, the process is killed and the in-flight request fails with kind `sessionTerminated`
