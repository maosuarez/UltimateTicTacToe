# Spec Delta

## MODIFIED Requirements

### Requirement: Engine Metrics
For every game played on the device, the application SHALL record the time taken by each move and the game duration, attributed to the agent that moved, and SHALL derive per agent the average and maximum time per move, average game duration, and the device's games per minute. Move times SHALL be taken from the per-match move timings delivered when a match ends, not from individual `tournament-move` events, which may be coalesced.

#### Scenario: Per-agent engine metrics
- **GIVEN** a finished local tournament between agents A and B
- **WHEN** the user opens "View info"
- **THEN** the panel shows for A and for B the average and maximum time per move and the average game duration, and the overall games per minute.

#### Scenario: Metrics are complete despite coalesced frames
- **GIVEN** a match in which some boards were never emitted as `tournament-move` events
- **WHEN** the match ends
- **THEN** every move's time is included in the agent metrics
