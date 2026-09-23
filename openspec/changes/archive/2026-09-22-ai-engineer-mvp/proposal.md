## Why

We want to position the platform for an "AI Engineer for a Day" event, targeting people with zero programming or AI knowledge. They should be able to build a custom AI model (like MCTS) to play Ultimate Tic Tac Toe using a visual block-based interface (no code). This makes AI concepts accessible. Additionally, we need a local tournament system to pit these custom models against each other to see which is best, distributing the compute load by running matches locally before uploading results.

## What Changes

- Introduce a visual, block-based AI builder interface in the desktop app where users can construct AI behaviors (e.g., MCTS components, heuristics) without writing code.
- Implement validation rules within the blocks so users cannot create "broken" or invalid models (Frankenstein models that always crash).
- Ensure the builder allows for high variety so that different models have different strengths and weaknesses, making competitions interesting and balanced.
- Create a local tournament engine that can load multiple user-created AI models (e.g., 5 opponents).
- The local engine will run matches round-robin style (e.g., User Model vs Model 2 playing twice, alternating the starting player).
- Correlate and aggregate tournament match results locally before uploading to the cloud to determine the overall winner.
- Tournament matches are displayed to the user in a high-speed fast-forward view (visibly fast but not at playable speed), providing an interactive waiting experience during execution. Each match is also persisted locally for post-tournament replay and review.
- Custom AI models are signed with the creator's user account at save time, establishing authorship so that tournament results can be attributed to the correct player.
- From the AI Builder workspace, users can initiate a local test match against their current model at any time (without saving first) to validate that it works and gauge its strength before submitting to the competition. The experience is identical to playing against the existing hardcoded AI models.
- Focus exclusively on the desktop application for these compute-heavy and local-execution features.

## Capabilities

### New Capabilities
- `visual-ai-builder`: Defines the visual block interface, the mapping of blocks to AI logic, the validation rules to prevent broken models, and the test-play flow that lets users play a full game against their current model before submitting.
- `local-tournament-engine`: Defines the system for loading multiple AI models locally, orchestrating round-robin matches, visualizing them in fast-forward, persisting match replays, and aggregating results.

### Modified Capabilities
- `ai-engine`: Updating the existing AI engine requirements to support dynamic execution of models generated from the visual builder, rather than just hardcoded Rust/Python models.

## Impact

- **UI/UX**: Major addition of a new builder workspace, tournament dashboard, fast-forward match viewer, and post-tournament replay browser.
- **Desktop Core (Tauri/Rust)**: Needs a new runner to interpret/execute block-based AI configurations dynamically. Needs an orchestrator for running multiple local games in parallel or sequence. Must also emit per-move game state events (`tournament-move`) to the frontend during matches and persist full match logs to local SQLite. Requires introducing embedded SQLite (via `rusqlite`) as new infrastructure and adding `tokio` as a direct dependency.
- **Backend/Cloud**: Needs an endpoint to receive aggregated tournament results. Model records must carry a `creator_user_id` field for authorship attribution. Model distribution from cloud to clients is deferred to a post-MVP change.
- **Game Engine**: Must support fast execution for local tournament matches, emitting board state on every move.
