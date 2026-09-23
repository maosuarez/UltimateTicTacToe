## ADDED Requirements

### Requirement: Authentic Match Filter Taxonomy
The match discovery interface across desktop and web SHALL provide filter controls restricted to legitimate game parameters (`All`, `Blitz`, `Rapid`, `Ranked`), excluding non-existent regional categories.

#### Scenario: Inspecting filter chips on Join Game
- **GIVEN** the user opens the Join Game screen on desktop
- **WHEN** inspecting the available filter buttons
- **THEN** only `All`, `Blitz`, `Rapid`, and `Ranked` chips are rendered.

### Requirement: Deduplicated Leaderboard Placement
The global leaderboard view SHALL avoid duplicate personal rankings by displaying the authenticated user's pinned position footer only when their rank is not already visible within the top 3 podium cards.

#### Scenario: Current user is in the top 3 podium
- **GIVEN** an authenticated user whose global rank is 3
- **WHEN** viewing the Global Ranking page
- **THEN** the user's card in the top 3 podium displays a "YOU" badge, and the pinned footer row below the podium is suppressed.

#### Scenario: Current user is ranked outside the podium
- **GIVEN** an authenticated user whose global rank is 15
- **WHEN** viewing the Global Ranking page
- **THEN** the top 3 podium displays the top 3 players, and the pinned footer row displays the user's #15 standing.
