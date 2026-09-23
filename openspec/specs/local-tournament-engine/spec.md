# Local Tournament Engine Specification

## Purpose
Defines the system for loading multiple user-created AI models locally, orchestrating round-robin tournament matches, visualizing them in fast-forward, persisting match replays, and aggregating results.

## Requirements

### Requirement: Multi-Model Registration and Loading
The local tournament engine SHALL be able to load a set of multiple user-defined AI models (minimum 2, maximum 20) concurrently from local storage or downloaded from the cloud.

#### Scenario: Starting a tournament
- **GIVEN** a user wants to evaluate their model against others
- **WHEN** they initiate a tournament
- **THEN** the engine successfully loads the user's model and the specified opponent models into memory.

### Requirement: Round-Robin Match Orchestration
The engine SHALL execute a round-robin of series: every unordered pair of models SHALL play a series of N games, where N is the tournament's games-per-pairing setting (integer, minimum 10, default 10). Within a series the first player (X) SHALL alternate game by game, starting with the model listed first, so that each model plays X in ⌈N/2⌉ or ⌊N/2⌋ games of the series. A tournament of n models therefore plays exactly N·n·(n−1)/2 games.

#### Scenario: Two-player tournament schedule
- **GIVEN** a tournament with Model A and Model B and no games-per-pairing value supplied
- **WHEN** the games are orchestrated
- **THEN** the engine plays exactly 10 games between A and B, A plays X in games 1, 3, 5, 7 and 9, and B plays X in games 2, 4, 6, 8 and 10.

#### Scenario: Custom series length
- **GIVEN** a tournament with 3 models and games-per-pairing set to 12
- **WHEN** the games are orchestrated
- **THEN** the engine plays exactly 36 games (3 pairs × 12) and every model plays 24 games, 12 of them as X.

#### Scenario: Series length below the minimum
- **GIVEN** a tournament request with games-per-pairing set to 9
- **WHEN** the tournament is started
- **THEN** the engine rejects the request with an error naming the minimum of 10 and plays no game.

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
Upon completion of all scheduled games, the engine SHALL aggregate the results (wins, losses, draws) summed over every game of every series and upload the final standings to the cloud backend. The upload SHALL carry the games-per-pairing value, and the backend SHALL accept it only if the totals are consistent with a round-robin of series of that length.

#### Scenario: Tournament concludes
- **GIVEN** all games of a 2-model tournament with games-per-pairing 10 finish
- **WHEN** the engine compiles results
- **THEN** it generates a summary payload with total games 10, games-per-pairing 10 and per-model authorship from `signed_by`, in which each model's wins + losses + draws equals 10, and posts it to the Supabase backend.

#### Scenario: Inconsistent series totals are rejected
- **GIVEN** an upload claiming games-per-pairing 10 for 3 models but a model whose wins + losses + draws is not 20
- **WHEN** the backend validates it
- **THEN** the upload is rejected as invalid and nothing is stored.
