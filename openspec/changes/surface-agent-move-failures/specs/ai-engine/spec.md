# Spec Delta

## ADDED Requirements

### Requirement: Agent Move Failure Handling
When an agent (Python, built-in or custom model) fails to produce a move that the game engine accepts, the desktop app SHALL end the game as a forfeit of the agent side with termination reason `agent_failure`, and SHALL show the failure kind and message, plus the captured stderr or traceback when available. The game store's move action SHALL report whether a move was applied instead of ignoring rejected moves silently.

#### Scenario: Agent raises an exception
- **GIVEN** a game against a Python agent whose `act()` raises
- **WHEN** it is the agent's turn
- **THEN** the game ends with the human as winner and reason `agent_failure`, and the result modal shows the exception message and traceback tail

#### Scenario: Rejected move does not freeze the game
- **GIVEN** an agent returns a move that `applyMove` rejects
- **WHEN** the hook applies it
- **THEN** `makeMove` returns `{ ok: false, reason: 'invalid_move' }` and the game ends with reason `agent_failure` instead of waiting indefinitely

#### Scenario: No repeated request after failure
- **GIVEN** an agent move request has failed
- **WHEN** the component re-renders
- **THEN** no further move request is sent for that game
