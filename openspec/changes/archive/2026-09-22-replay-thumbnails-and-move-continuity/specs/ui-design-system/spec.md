## ADDED Requirements

### Requirement: Match Replay Visual Macroboard Previews
The saved replays view across desktop and web SHALL render a graphical macroboard (`MetaBoard`) preview on each match replay card, displaying the 3×3 grid of captured sub-boards (X, O, drawn, or active) representing the outcome of the match instead of a static text or gradient placeholder.

#### Scenario: Rendering replay card with completed macroboard
- **GIVEN** a recorded match where Player X captured 3 sub-boards and Player O captured 2
- **WHEN** the user views the Saved Replays page
- **THEN** the replay card displays a miniature 3×3 macroboard illustrating the captured sub-boards in respective player accent colors.

#### Scenario: Responsive fallback while moves are loading
- **GIVEN** a replay list where move logs are loading or unavailable
- **WHEN** the replay card is rendered
- **THEN** a styled neutral macroboard outline is displayed without visual clipping or distorted aspect ratios.
