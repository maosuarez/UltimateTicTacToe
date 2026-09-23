## ADDED Requirements

### Requirement: Visual Block Input and Output Contract Indicators
The visual builder interface SHALL clearly indicate the connection contracts (input types, arity constraints, and output types) for each block both on the palette and on the canvas node.

#### Scenario: Inspecting block port requirements on canvas
- **GIVEN** a block node placed on the visual builder canvas
- **WHEN** the user inspects the node
- **THEN** each input port displays an explicit visual handle, a human-readable port label, an arity indicator (e.g., "1 Scorer", "up to 4 Scorers", or "0-1 Condition"), and a distinct shape/color badge.
- **AND** the output handle displays the produced type name with matching color and shape.

#### Scenario: Dragging incompatible connection
- **GIVEN** an active connection drag from an output handle
- **WHEN** hovering over an input handle with an incompatible type or an already saturated arity limit
- **THEN** the target handle highlights in an invalid error state and rejects the connection drop.

### Requirement: Model Information and Canonical Demo Guide
The visual builder SHALL provide an in-context guidance section accessible from an information action `(i)` adjacent to the active model name.

#### Scenario: Opening the model guide
- **GIVEN** a user editing or creating a model in the AI Builder
- **WHEN** the user clicks the information icon `(i)` next to the model name input
- **THEN** a guide modal or drawer opens displaying a canonical working model example (e.g. Heuristic Decider with Center and Block Win Scorers).
- **AND** the guide explains the purpose of each block type (Deciders, Scorers, Conditions) and how data flows from leaves to the root Decider.

#### Scenario: Loading or viewing the demo structure
- **GIVEN** the model information guide is open
- **WHEN** the user reviews the canonical demo model
- **THEN** the interface provides a preview diagram and an action to populate the canvas with the canonical template if the canvas is empty or after confirmation.
