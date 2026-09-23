## ADDED Requirements

### Requirement: Online Tournament Lobby and Agent Explorer Interface
The Tournament view SHALL provide an intuitive multi-tab interface featuring an online tournament lobby, tournament creation modal, dual-tab agent selector ("My Agents" and "Community Agents"), and a live match spectator board.

#### Scenario: Navigating tournament lobby and creation
- **GIVEN** a user on the Tournament page
- **WHEN** viewing the tournament lobby
- **THEN** available online tournaments are displayed with participant counts, status badges (Open, Running, Finished), and an action button to "Create Tournament" or "Join".

#### Scenario: Selecting agents across My Agents and Community Agents
- **GIVEN** a user selecting an agent to enter into a tournament or inspect
- **WHEN** opening the agent picker
- **THEN** the interface provides distinct tabs for "My Agents" (locally created and saved models) and "Community Agents" (models downloaded or retrieved from the cloud database).

#### Scenario: Live match spectator in active tournament
- **GIVEN** an active online or local tournament running matches
- **WHEN** the user selects an in-progress pairing to spectate
- **THEN** a live game board displays moves in real-time with move indicators and player colors, providing visual parity with the AI Laboratory mini-match viewer.
