## ADDED Requirements

### Requirement: Internationalized AI Builder Blocks
The AI Builder block palette, canvas nodes, parameter controls, and AST validation messages SHALL display localized labels, descriptions, parameter names, hints, and option choices corresponding to the active language preference (English or Spanish).

#### Scenario: Viewing the block palette in Spanish
- **GIVEN** the user has set the application language to Spanish (`es`)
- **WHEN** the user opens the AI Builder block palette
- **THEN** all category names (Deciders, Scorers, Conditions, Rules), block titles (e.g., "Movimiento Aleatorio", "Pensar a Futuro"), and descriptions are displayed in Spanish.

#### Scenario: Configuring block parameters in Spanish
- **GIVEN** a Minimax or Counter block placed on the canvas and language set to Spanish
- **WHEN** the user inspects or adjusts the parameter controls
- **THEN** the parameter labels (e.g., "Turnos hacia adelante"), hints, and dropdown options (e.g., "Casillas vacías en el tablero pequeño", "es exactamente") are rendered in Spanish.

#### Scenario: Dynamic language change on canvas
- **GIVEN** an active AI model with multiple connected blocks on the canvas
- **WHEN** the user switches the language in Settings from English to Spanish
- **THEN** all node headers, inputs, and descriptions on the canvas update reactively without modifying the underlying node IDs, AST connections, or compiled IR code.
