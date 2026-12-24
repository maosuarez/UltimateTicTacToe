## MODIFIED Requirements

### Requirement: Web Play Screen Idle and Match View Parity
When no game is active, the `/play` route SHALL render the animated "No Active Game" empty state card with animated SVG grid and quick action buttons. When a game is in progress, `/play` SHALL render the desktop match layout: the rival above the board, the player below it, and a panel with the state, the moves, the chat and the actions.

#### Scenario: Navigating to Play without an active match
- **GIVEN** no match is currently active in `gameStore`
- **WHEN** the user visits `/play`
- **THEN** an animated idle card is displayed with options to "Create Game" or "Join Game".

#### Scenario: Active match on Play route
- **GIVEN** a local or online match has commenced
- **WHEN** the user views `/play`
- **THEN** both player cards with clocks and captures, the macroboard, the move history and the actions are rendered, and the chat in online matches.

### Requirement: Web Create and Join Game View Parity
The web application SHALL provide wide, responsive `/create` and `/join` routes matching the desktop layout, including quick match, interactive private room code inputs, public room filters, and real-time multiplayer subscriptions.

#### Scenario: Browsing public rooms on Join page
- **GIVEN** open multiplayer rooms in Supabase
- **WHEN** the user visits `/join` in `apps/web`
- **THEN** the room list is populated and updates dynamically via real-time WebSocket/Supabase event subscriptions.

#### Scenario: Finding a rival
- **GIVEN** a public room of somebody else waiting with 5+3
- **WHEN** the player chooses Online with 5+3 and selects "Find a rival"
- **THEN** they join that room, and with no such room they wait in a public one of their own

### Requirement: Web Sidebar Navigation and Action Parity with Desktop
The web sidebar navigation SHALL mirror the categories, routes, badges, and controls defined in the desktop application, and SHALL also give direct access to History and My Profile in the Account section.

#### Scenario: Navigation categories match desktop taxonomy
- **GIVEN** an authenticated or guest user viewing the web sidebar
- **WHEN** the primary and secondary navigation sections are displayed
- **THEN** the Game section includes Home, Play (`/play`), Create Game (`/create`), Join Game (`/join`), and Current Lobby (`/lobby`), limited to the items valid for the current game state.
- **AND** the Account section includes My Profile (`/profile`), History (`/history`), Achievements (`/achievements`), Global Ranking (`/ranking`), and Friends (`/friends`).

#### Scenario: Web sidebar footer actions
- **GIVEN** an expanded web sidebar
- **WHEN** inspecting the sidebar footer
- **THEN** the footer displays the user avatar, display name, ELO or Guest status, a settings dialog button, and a sign-out button triggering a confirmation modal.

#### Scenario: Old address of Saved Replays
- **GIVEN** a saved link to `/replays`
- **WHEN** it is opened
- **THEN** History is shown

### Requirement: Resignation Confirmation Preference
The web application SHALL ask for confirmation before resigning a local match only when the "Confirm resignation" setting is enabled, and SHALL always ask in an online match.

#### Scenario: Confirmation disabled
- **GIVEN** a local match and the setting disabled
- **WHEN** the player selects Resign
- **THEN** the match ends by resignation without a dialog

#### Scenario: Confirmation enabled
- **GIVEN** the setting is enabled
- **WHEN** the player selects Resign
- **THEN** a confirmation dialog is shown and the match continues unless they confirm

#### Scenario: Online match
- **GIVEN** an online match and the setting disabled
- **WHEN** the player selects Resign
- **THEN** a confirmation dialog says what the resignation costs
