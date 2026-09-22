# visual-builder Specification

## Purpose
Provides a visual, block-based interface allowing users to define AI behaviors by mapping game events and conditions to logical AST instructions executable by the AI engine.

## Requirements

### Requirement: Visual Blocks to AST Translation
The system SHALL translate connected visual blocks into a valid JSON Abstract Syntax Tree (AST) representing the AI's logic.

#### Scenario: Translating a simple condition
- **GIVEN** a visual block arrangement "If Center is empty, Play Center"
- **WHEN** the user saves the AI brain
- **THEN** the system generates a JSON AST with an conditional node checking the center cell and an action node executing a move in the center.

### Requirement: AST Execution by AI Engine
The system SHALL allow the Rust or Python AI engine to execute the generated AST against the current board state to determine the next move.

#### Scenario: Evaluating an AI Turn
- **GIVEN** an active match against a block-based AI
- **WHEN** it becomes the AI's turn
- **THEN** the engine evaluates the AST rules against the `boardUtils` state and executes the resolved legal move.
