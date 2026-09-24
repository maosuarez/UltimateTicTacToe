## MODIFIED Requirements

### Requirement: Model Information and Canonical Demo Guide
The visual builder SHALL provide an in-context guidance section accessible from an information action `(i)` adjacent to the active model name. The canonical demo model and every example in the guide SHALL be built only from glass-box blocks (no `minimax`, `flat_monte_carlo` or `win_or_block`).

#### Scenario: Opening the model guide
- **GIVEN** a user editing or creating a model in the AI Builder
- **WHEN** the user clicks the information icon `(i)` next to the model name input
- **THEN** a guide modal or drawer opens displaying a canonical working model example (e.g. Heuristic Decider with Center and Block Win Scorers).
- **AND** the guide explains the purpose of each block type (Deciders, Move Scorers, Questions, Move Checks, Evaluators and search blocks) and how data flows from leaves to the root Decider.

#### Scenario: Loading or viewing the demo structure
- **GIVEN** the model information guide is open
- **WHEN** the user reviews the canonical demo model
- **THEN** the interface provides a preview diagram and an action to populate the canvas with the canonical template if the canvas is empty or after confirmation.

#### Scenario: Guide explains hand-built look-ahead
- **GIVEN** the model information guide is open
- **WHEN** the user reads the search section
- **THEN** it shows how `after_my_move` followed by alternating `their_best_reply` / `my_best_reply` blocks over an Evaluator looks ahead one more move per block

## ADDED Requirements

### Requirement: Palette Categories for Glass-Box Blocks
The palette SHALL group blocks into these categories, in order: Events, Questions (sensors), Logic, Move Checks, Actions, Deciders, Move Scorers, Evaluators, Search. Every block SHALL appear in exactly one category. The palette SHALL NOT offer `minimax`, `flat_monte_carlo` or `win_or_block`. Every block's name, description and parameter labels SHALL be localized in English and Spanish.

#### Scenario: Browsing the palette
- **GIVEN** the AI Builder is open
- **WHEN** the user expands the palette
- **THEN** the Evaluators, Search and Move Checks categories list their blocks with localized names, and no removed block appears

### Requirement: Port Indicators for New Port Types
The `evaluator` and `move_check` port types SHALL each have a distinct color and handle shape on the palette and on canvas nodes, consistent with the existing contract indicators, and SHALL be named "Evaluator" and "Move Check" in the UI.

#### Scenario: Inspecting a search block
- **GIVEN** a `their_best_reply` node on the canvas
- **WHEN** the user inspects it
- **THEN** it shows an "Evaluator" input labelled with its arity "1 Evaluator", an optional "Quick look" input labelled "0-1 Evaluator", and an "Evaluator" output, all in the Evaluator color and shape
