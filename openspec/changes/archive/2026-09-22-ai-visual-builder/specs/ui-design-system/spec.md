## ADDED Requirements

### Requirement: Block Canvas Interface
The system SHALL provide an interactive "AI Laboratory" workspace featuring a draggable block canvas and a collapsible toolbox organized by category (Events, Sensors, Logic, Actions).

#### Scenario: Dropping a block on the canvas
- **GIVEN** the user is in the AI Laboratory
- **WHEN** the user drags a block from the toolbox and drops it onto the canvas
- **THEN** the block renders at the drop coordinates and can snap to compatible adjacent blocks.

### Requirement: Split Screen Real-time Testing
The Laboratory interface SHALL support a real-time testing layout displaying the block canvas alongside a live mini-match board.

#### Scenario: Running a test match
- **GIVEN** the AI Laboratory is open with an active AST
- **WHEN** the user clicks "Test Brain"
- **THEN** the mini-match board executes a simulated game where one side uses the current canvas logic, displaying moves as they happen.
