# Spec Delta

## MODIFIED Requirements

### Requirement: Fast-Forward Match Visualization
Tournament matches SHALL make their board state visible to the frontend through `tournament-move` Tauri events carrying the full board state of a match. Emission SHALL be decoupled from simulation: workers SHALL NOT block or sleep waiting for emissions. The Rust side SHALL keep a minimum **16ms gap** between consecutive `tournament-move` emissions to align with the frontend's `requestAnimationFrame` cadence; when a match advances several moves within one gap, only its latest board SHALL be emitted. The frontend SHALL render these events as a high-speed fast-forward animation (visibly fast but not at a playable pace) so the user has an interactive, non-blank waiting experience during tournament execution.

#### Scenario: Watching a match in progress
- **GIVEN** a tournament match is running between two models
- **WHEN** moves are computed by Rust
- **THEN** `tournament-move` events carrying the latest board of the match are emitted with at least 16ms spacing between consecutive events, and the frontend updates the fast-forward viewer within a single animation frame.

#### Scenario: Simulation is not throttled by the UI
- **GIVEN** a tournament with 4 workers and models that answer in under 1 ms
- **WHEN** the tournament runs
- **THEN** its total duration is bounded by computation, not by the number of moves times 16ms

## ADDED Requirements

### Requirement: Per-Match Move Timings
When a match ends, the `tournament-progress` event with status `ended` SHALL carry the time taken by every move of that match, separated by side, so that consumers do not depend on receiving every `tournament-move` event.

#### Scenario: Timings survive coalesced frames
- **GIVEN** a match whose 40 moves were emitted as 12 coalesced `tournament-move` events
- **WHEN** the match ends
- **THEN** the ended progress event lists 40 move timings split between X and O
