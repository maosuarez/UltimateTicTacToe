## Purpose

Defines the system for loading multiple user-created AI models locally, orchestrating round-robin tournament matches, visualizing them in fast-forward, persisting match replays, and aggregating results.

## ADDED Requirements

### Requirement: Multi-Model Registration and Loading
The local tournament engine SHALL be able to load a set of multiple user-defined AI models (minimum 2, maximum 20) concurrently from local storage or downloaded from the cloud.

#### Scenario: Starting a tournament
- **GIVEN** a user wants to evaluate their model against others
- **WHEN** they initiate a tournament
- **THEN** the engine successfully loads the user's model and the specified opponent models into memory.

### Requirement: Round-Robin Match Orchestration
The engine SHALL execute matches in a round-robin format, ensuring every model plays every other model at least twice (once as player 1, once as player 2).

#### Scenario: Two-player tournament schedule
- **GIVEN** a tournament with Model A and Model B
- **WHEN** the matches are orchestrated
- **THEN** the engine schedules and plays exactly two matches: Model A vs Model B (A starts), and Model B vs Model A (B starts).

### Requirement: Fast-Forward Match Visualization
Tournament matches SHALL emit a `tournament-move` Tauri event to the frontend after every individual move, carrying the full board state. The Rust side SHALL insert a minimum **16ms delay** between consecutive `tournament-move` emissions to align with the frontend's `requestAnimationFrame` cadence and prevent event flooding. The frontend SHALL render these events as a high-speed fast-forward animation (visibly fast but not at a playable pace) so the user has an interactive, non-blank waiting experience during tournament execution.

#### Scenario: Watching a match in progress
- **GIVEN** a tournament match is running between two models
- **WHEN** each move is computed by Rust
- **THEN** a `tournament-move` Tauri event is emitted with the updated board state (with at least 16ms spacing from the previous event), and the frontend updates the fast-forward viewer within a single animation frame.

### Requirement: Match Recording and Replay
The full move sequence of every completed tournament match SHALL be persisted to local SQLite (as an ordered array of moves). After the tournament ends, any recorded match SHALL be loadable from the replay browser for step-by-step review.

#### Scenario: Reviewing a match after the tournament
- **GIVEN** a tournament has concluded
- **WHEN** the user opens the replay browser and selects a match
- **THEN** the recorded move sequence is loaded from SQLite and the user can navigate it move by move at any speed.

### Requirement: Model Authorship Signature
Every custom AI model SHALL carry a `signed_by` field containing the `user_id` and `display_name` of the Supabase-authenticated account that created it. This field is injected by the frontend at model-save time. Additionally, at save time, the model IR SHALL be uploaded to Supabase where the server generates and stores a `model_hash` (SHA-256 of the IR JSON) along with a `registered_at` timestamp. When the cloud receives tournament results, it validates that each `model_hash` was registered by the claimed `creator_user_id` before persisting standings.

#### Scenario: Uploading tournament results with authorship
- **GIVEN** a tournament concludes and models have valid `signed_by` fields
- **WHEN** the engine uploads the final standings
- **THEN** the server verifies each model's `model_hash` was registered by the claimed `creator_user_id`, attributes verified results to the correct user, and rejects results with unregistered or mismatched model hashes.

### Requirement: Result Aggregation and Upload
Upon completion of all scheduled matches, the engine SHALL aggregate the results (wins, losses, draws) and upload the final standings to the cloud backend.

#### Scenario: Tournament concludes
- **GIVEN** all matches in a tournament finish
- **WHEN** the engine compiles results
- **THEN** it generates a summary payload (including per-model authorship from `signed_by`) and posts it to the Supabase backend.
