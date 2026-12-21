# Visual AI Builder Specification

## Purpose
Defines the behavior, validation rules, and test-play flow for the visual, block-based UI (built with `@xyflow/react`) that allows users to construct AI opponents without code. This MVP establishes the canvas infrastructure and interpreter scaffold with a minimal starter set of blocks; the complete block taxonomy and IR schema will be specified in a dedicated follow-up change.

## Requirements

### Requirement: Block-Based AI Construction Interface
The system SHALL provide a visual drag-and-drop builder in the desktop app where users can construct AI decision logic by connecting predefined functional blocks: position Evaluators, hand-wired search blocks, Move Checks, Move Scorers, Questions, Logic and Deciders. No block SHALL embed a complete decision algorithm (such as minimax, Monte Carlo or a win-or-block rule); such strategies SHALL be assembled from blocks.

#### Scenario: User opens AI Builder
- **GIVEN** a user navigates to the AI Engineering workspace
- **WHEN** the interface loads
- **THEN** it displays a palette of available AI blocks and a canvas for assembly.

#### Scenario: Building look-ahead by hand
- **GIVEN** a user wants the model to look three moves ahead
- **WHEN** they wire `best_scored ← after_my_move ← their_best_reply ← my_best_reply ← <Evaluator>`
- **THEN** the model validates and searches exactly those three plies

### Requirement: Real-time Model Validation
The visual builder SHALL validate connected block logic in real-time to prevent the creation of invalid or crashing AI models ("Frankenstein models"). A model SHALL NOT be savable if validation fails. Validation SHALL include the reply-alternation rule and the rejection of removed block kinds.

#### Scenario: Connecting incompatible blocks
- **GIVEN** a user is building an AI model on the canvas
- **WHEN** they attempt to connect a block that outputs a boolean to an input that expects a board state array
- **THEN** the builder prevents the connection, displays an error indicator, and disables the save button.

#### Scenario: Saving a valid model
- **GIVEN** a user has assembled a fully connected, valid model, such as a hand-built search chain over an Evaluator sum
- **WHEN** they click save
- **THEN** the model passes validation, is serialized into a JSON structure, saved locally, and uploaded to the Supabase backend where the server registers its hash and timestamp to secure authorship.

#### Scenario: Non-alternating reply chain
- **GIVEN** a canvas where a `their_best_reply` feeds another `their_best_reply`
- **WHEN** validation runs
- **THEN** the second block is marked invalid with an alternation message, and saving and test-play are disabled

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

### Requirement: Comprehensive Block Palette Filtering and Categorization
The AI Builder block palette SHALL provide filtering across all supported IR output port types (`selector`, `scorer`, `condition`, `evaluator`, `move_check`) as well as `all`. Selecting an output type chip in `PaletteFilters` or its shortcut in `PaletteRail` SHALL filter the visible blocks to those matching the selected output type, and each category's block count badge SHALL dynamically reflect the count of matching blocks currently visible within that category. The "Actions" category SHALL contain the 4 dedicated move action blocks (`play_center`, `play_corner`, `play_cell`, `random_move`).

#### Scenario: Filtering by Evaluators or Move Checks
- **GIVEN** a user is in the AI Builder with the block palette open
- **WHEN** the user selects the "Evaluators" filter chip
- **THEN** only blocks whose output type is `evaluator` (such as `eval_game_over`, `eval_boards_won`, `eval_sum`) are displayed in the palette, and non-matching categories are hidden.
- **WHEN** the user selects the "Move Checks" filter chip
- **THEN** only blocks whose output type is `move_check` (such as `move_wins_game`, `move_sends_to`, `move_not`) are displayed.

#### Scenario: Dynamic Category Count Badges
- **GIVEN** the block palette displays categories with count badges
- **WHEN** a filter query or type filter is active
- **THEN** each visible category's count badge displays the number of blocks matching the current filter in that category, and clearing the filter restores the full category counts (e.g. 4 for Actions).

### Requirement: AI Builder Model Guide and Diagram Presentation
The "How AI models work" guide modal (`BuilderGuideModal`) SHALL display data flow and look-ahead search architecture in an expanded, legible layout with a modal container width of up to 1080px (or 95vw). The demo model diagram (`BuilderGuideDiagram`) and search look-ahead diagram (`BuilderSearchDiagram`) SHALL provide generous padding, distinct block shapes and labels, and clear horizontal flow without clipping block text or labels, enabling horizontal scrolling with visible scroll indicators when content exceeds the viewport width.

#### Scenario: Viewing Strategy Diagrams in Model Guide
- **GIVEN** a user opens the "How AI models work" guide modal from the AI Builder
- **WHEN** viewing the "Example: Smart Heuristic" and "Looking ahead" diagrams
- **THEN** the modal width accommodates multi-stage blocks and arrows comfortably, all block titles and parameter details remain fully visible without vertical or horizontal squishing, and horizontal scrolling is smooth if viewed on smaller screens.

### Requirement: Non-Destructive Model Evolution
Changes to the IR schema or block catalog SHALL NOT delete user models, locally or on the server, nor the tournament records that reference them. Each IR version change SHALL provide a deterministic migration from every supported older version, verified against shared test vectors in Rust and TypeScript. A model that cannot be migrated SHALL be marked retired with a reason: it remains listed and exportable, but cannot be played or registered. The server SHALL refuse to register a model containing a removed block kind with the code `UNSUPPORTED_BLOCK`.

#### Scenario: Model with a removed block
- **GIVEN** the local library holds a model that uses `minimax`
- **WHEN** the app loads the library
- **THEN** the model is listed as retired with the reason "uses removed block minimax", can be exported, and cannot start a game

#### Scenario: Automatic migration
- **GIVEN** a valid version-2 IR with no removed blocks
- **WHEN** it is loaded by an app whose current IR version is 3
- **THEN** it is migrated to version 3 and behaves identically to the original on the shared test vectors

#### Scenario: Tournament history preserved
- **GIVEN** a registered model that appears in past tournament standings
- **WHEN** the model is retired
- **THEN** the past standings and participants still reference it and remain visible

#### Scenario: Server refuses a removed kind
- **GIVEN** an authenticated user
- **WHEN** they call model registration with an IR that contains `win_or_block`
- **THEN** registration fails with the code `UNSUPPORTED_BLOCK` and no row is created
