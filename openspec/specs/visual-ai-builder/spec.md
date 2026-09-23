# Visual AI Builder Specification

## Purpose
Defines the behavior, validation rules, and test-play flow for the visual, block-based UI (built with `@xyflow/react`) that allows users to construct AI opponents without code. This MVP establishes the canvas infrastructure and interpreter scaffold with a minimal starter set of blocks; the complete block taxonomy and IR schema will be specified in a dedicated follow-up change.

## Requirements

### Requirement: Block-Based AI Construction Interface
The system SHALL provide a visual drag-and-drop builder in the desktop app where users can construct AI decision logic by connecting predefined functional blocks (e.g., MCTS node expansion, Minimax evaluation, heuristic scoring).

#### Scenario: User opens AI Builder
- **GIVEN** a user navigates to the AI Engineering workspace
- **WHEN** the interface loads
- **THEN** it displays a palette of available AI blocks and a canvas for assembly.

### Requirement: Real-time Model Validation
The visual builder SHALL validate connected block logic in real-time to prevent the creation of invalid or crashing AI models ("Frankenstein models"). A model SHALL NOT be savable if validation fails.

#### Scenario: Connecting incompatible blocks
- **GIVEN** a user is building an AI model on the canvas
- **WHEN** they attempt to connect a block that outputs a boolean to an input that expects a board state array
- **THEN** the builder prevents the connection, displays an error indicator, and disables the save button.

#### Scenario: Saving a valid model
- **GIVEN** a user has assembled a fully connected, valid MCTS structure
- **WHEN** they click save
- **THEN** the model passes validation, is serialized into a JSON structure, saved locally, and uploaded to the Supabase backend where the server registers its hash and timestamp to secure authorship.

### Requirement: Test Play Against Custom Model
From the AI Builder, the user SHALL be able to initiate a local single-player match against their current model at any point, without requiring a prior save. The canvas state SHALL be persisted in a Zustand store (`aiBuilderStore`) to survive the navigation to the game screen and back. The game experience SHALL be identical to playing against the existing hardcoded AI models (same board UI, same 200ms AI response delay). The match SHALL use the IR currently on the canvas, passed via the `start_custom_model_session` IPC command, not a previously saved version.

#### Scenario: User test-plays before saving
- **GIVEN** a user has assembled blocks on the AI Builder canvas (valid or partially valid)
- **WHEN** they click the "Play against this model" button
- **THEN** their canvas state is saved in `aiBuilderStore`, navigation switches to the game screen, and a single-player game starts using the current canvas IR as the opponent.

#### Scenario: Iterating on the model between test games
- **GIVEN** a user just finished a test game and wants to adjust the model
- **WHEN** they return to the canvas and modify blocks
- **THEN** they can immediately start a new test game reflecting the updated IR without needing to save between iterations.
