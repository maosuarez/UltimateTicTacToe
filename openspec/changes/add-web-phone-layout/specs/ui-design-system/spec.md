# Spec Delta

## ADDED Requirements

### Requirement: Match View on Small Screens
At every supported width, the web match view SHALL show both players, whose turn it is, both clocks and the board at the same time. Board cells SHALL be at least 32px wide at a viewport width of 360px. Move history and chat SHALL remain reachable.

#### Scenario: Playing on a phone
- **GIVEN** a match in progress on a viewport 360px wide
- **WHEN** the player looks at the match view
- **THEN** the board and both clocks are visible and every cell can be tapped

#### Scenario: Side panels are hidden
- **GIVEN** a viewport too narrow for the three-column layout
- **WHEN** a match is in progress
- **THEN** clocks, move history and chat are still available
