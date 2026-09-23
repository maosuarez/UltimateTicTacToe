## ADDED Requirements

### Requirement: Rigid 1:1 Board Grid Alignment and Symmetry
The Ultimate Tic Tac Toe board (`UltimateBoard`) and its child sub-boards (`SubBoard`) SHALL maintain a strict 1:1 square aspect ratio with uniform cell dimensions and consistent alignment across all supported resolutions and host containers (including match page, replay viewer, and laboratory mini-match).

#### Scenario: Rendering game board without visual drift or clipping
- **GIVEN** an active match or preview board in `GamePage`, `ReplayPage`, or `LabMiniMatch`
- **WHEN** the viewport or parent container resizes
- **THEN** all nine sub-boards and eighty-one cells maintain equal square dimensions with uniform grid gaps without vertical clipping or horizontal overflow.
- **AND** state indicators (such as active sub-board glows, hover states, and last-move outlines) use inset/box-sizing rules that prevent cell dimension distortion or sub-board shifting ("desfase").
