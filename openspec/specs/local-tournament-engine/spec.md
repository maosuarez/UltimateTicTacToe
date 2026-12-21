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
Tournament matches SHALL make their board state visible to the frontend through `tournament-move` Tauri events carrying the full board state of a match. Emission SHALL be decoupled from simulation: workers SHALL NOT block or sleep waiting for emissions. The Rust side SHALL keep a minimum **16ms gap** between consecutive `tournament-move` emissions to align with the frontend's `requestAnimationFrame` cadence; when a match advances several moves within one gap, only its latest board SHALL be emitted. The frontend SHALL render these events as a high-speed fast-forward animation (visibly fast but not at a playable pace) so the user has an interactive, non-blank waiting experience during tournament execution.

#### Scenario: Watching a match in progress
- **GIVEN** a tournament match is running between two models
- **WHEN** moves are computed by Rust
- **THEN** `tournament-move` events carrying the latest board of the match are emitted with at least 16ms spacing between consecutive events, and the frontend updates the fast-forward viewer within a single animation frame.

#### Scenario: Simulation is not throttled by the UI
- **GIVEN** a tournament with 4 workers and models that answer in under 1 ms
- **WHEN** the tournament runs
- **THEN** its total duration is bounded by computation, not by the number of moves times 16ms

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

### Requirement: Per-Match Move Timings
When a match ends, the `tournament-progress` event with status `ended` SHALL carry the time taken by every move of that match, separated by side, so that consumers do not depend on receiving every `tournament-move` event.

#### Scenario: Timings survive coalesced frames
- **GIVEN** a match whose 40 moves were emitted as 12 coalesced `tournament-move` events
- **WHEN** the match ends
- **THEN** the ended progress event lists 40 move timings split between X and O

### Requirement: Tournament Cancellation
The user SHALL be able to cancel a running local tournament. On cancellation the engine SHALL stop starting new matches, SHALL interrupt matches in progress within one second, SHALL discard interrupted matches without saving a replay, and SHALL return a `cancelled` outcome listing the matches completed so far. A cancelled tournament SHALL NOT upload standings.

#### Scenario: Cancelling mid-run
- **GIVEN** a running tournament with 4 workers and 20 of 60 games completed
- **WHEN** the user confirms "Cancel tournament"
- **THEN** within one second all workers stop, the 20 completed replays remain loadable, no replay is stored for interrupted games, and the outcome is `cancelled`

#### Scenario: No upload after cancel
- **GIVEN** a cancelled tournament
- **WHEN** the run resolves
- **THEN** no standings are sent to the backend

#### Scenario: Cancelling a finished tournament
- **GIVEN** a tournament that has already finished
- **WHEN** `cancel_local_tournament` is invoked with its id
- **THEN** the command fails with `notRunning` and nothing changes

### Requirement: Reproducible Tournament Games
Each tournament SHALL have a seed, and each game SHALL derive its RNG seed from the tournament seed and its game index. Replays SHALL store the game seed and the budget semantics version. Re-running a tournament with the same models and seed SHALL produce identical games regardless of worker count or machine load, except for games flagged as timed out.

#### Scenario: Identical re-run
- **GIVEN** a finished tournament with seed S
- **WHEN** it is run again with the same models, seed S and a different worker count
- **THEN** every replay is move-for-move identical

#### Scenario: Legacy replays
- **GIVEN** a replay recorded before this change
- **WHEN** it is loaded
- **THEN** it is shown normally and marked as not reproducible
