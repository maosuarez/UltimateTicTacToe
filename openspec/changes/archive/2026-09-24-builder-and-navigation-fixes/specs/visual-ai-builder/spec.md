## ADDED Requirements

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
