## MODIFIED Requirements

### Requirement: Split Screen Responsive Layout
The desktop match view SHALL place the rival above the board and the player below it, each with their clock and captured boards, and a side panel with the state of the match, its moves and its actions. It SHALL fit resolutions $\ge 1280\times 720$.

#### Scenario: Viewport Resize
- **GIVEN** desktop viewports varying from 1280x720 up to 4K
- **WHEN** the window is resized
- **THEN** the board scales proportionally without vertical clipping or horizontal scrollbars.

### Requirement: Deduplicated Leaderboard Placement
The global leaderboard SHALL show each player once: the top 3 on the podium and the rest in the list. The authenticated user's own place SHALL carry a "YOU" badge and, outside the podium, SHALL stay in view while the list scrolls.

#### Scenario: Current user is in the top 3 podium
- **GIVEN** an authenticated user whose global rank is 3
- **WHEN** viewing the Global Ranking page
- **THEN** their place on the podium displays a "YOU" badge and no other row shows them.

#### Scenario: Current user is ranked outside the podium
- **GIVEN** an authenticated user whose global rank is 15
- **WHEN** viewing the Global Ranking page
- **THEN** the podium displays the top 3 players and the row of the user's #15 standing stays in view.

### Requirement: Match Replay Visual Macroboard Previews
The match history on desktop and the saved replays view on web SHALL render a graphical macroboard (`MetaBoard`) preview on each match replay card, displaying the 3×3 grid of captured sub-boards (X, O, drawn, or active) representing the outcome of the match instead of a static text or gradient placeholder.

#### Scenario: Rendering replay card with completed macroboard
- **GIVEN** a recorded match where Player X captured 3 sub-boards and Player O captured 2
- **WHEN** the user views those matches
- **THEN** the replay card displays a miniature 3×3 macroboard illustrating the captured sub-boards in respective player accent colors.

#### Scenario: Responsive fallback while moves are loading
- **GIVEN** a replay list where move logs are loading or unavailable
- **WHEN** the replay card is rendered
- **THEN** a styled neutral macroboard outline is displayed without visual clipping or distorted aspect ratios.

## ADDED Requirements

### Requirement: Player Profile Insights
A desktop profile SHALL show the rating over the latest rated matches, how the player plays once there are at least 5 matches to judge, and, on the profile of somebody else, the record between both. It SHALL offer the way back to the previous screen.

#### Scenario: Profile of a friend
- **GIVEN** a friend opened from the friends list
- **WHEN** the profile is shown
- **THEN** it has their rating line, the record between both, and a way back to Friends

#### Scenario: New player
- **GIVEN** a player with 2 finished matches
- **WHEN** their profile is shown
- **THEN** it says that more matches are needed instead of naming a style
