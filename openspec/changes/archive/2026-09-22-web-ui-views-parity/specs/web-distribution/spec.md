## ADDED Requirements

### Requirement: Dynamic Database Global Ranking and Conditional Stats
The web application SHALL fetch live ranking data directly from the Supabase database (`profiles` and `user_stats`) with dynamic rank assignment and calculated win-rate percentages. Personalized user statistics SHALL only be fetched when an active authenticated user session is present.

#### Scenario: Viewing global ranking with database entries
- **GIVEN** registered players exist in the database with recorded matches
- **WHEN** any user navigates to `/ranking` in `apps/web`
- **THEN** the top 3 players are displayed in gold/silver/bronze podium cards and remaining players in a scrollable ranked list populated dynamically from Supabase.

#### Scenario: Unauthenticated or guest user visits statistics view
- **GIVEN** a guest user or unauthenticated visitor
- **WHEN** user profile or match history statistics are rendered
- **THEN** the application suppresses authenticated API calls and renders guest/unranked fallback states without network errors.

### Requirement: Streamlined Web Sidebar Navigation
The web sidebar SHALL categorize primary navigation items cleanly without placing historical logs or profile links inside the active gameplay category.

#### Scenario: Inspecting web primary navigation
- **GIVEN** the expanded web sidebar
- **WHEN** viewing the Game section
- **THEN** the Game section displays only Home (`/`), Play (`/play`), Create Game (`/create`), Join Game (`/join`), and Current Lobby (`/lobby`), and excludes History and Profile.

### Requirement: Web Settings View Parity
The web application SHALL provide a full-featured `/settings` page mirroring desktop `ViewSettings`, and clicking the settings gear in the sidebar footer SHALL navigate to this page.

#### Scenario: Accessing settings from sidebar footer
- **GIVEN** an active web session
- **WHEN** the user clicks the settings gear icon in the sidebar footer
- **THEN** the web app routes to `/settings` displaying Appearance, Audio, Gameplay, Accessibility, Account, and Developer configuration tabs.

### Requirement: Web Play Screen Idle and Match View Parity
When no game is active, the `/play` route SHALL render the animated "No Active Game" empty state card with animated SVG grid and quick action buttons. When a game is in progress, `/play` SHALL render the complete 3-column game layout.

#### Scenario: Navigating to Play without an active match
- **GIVEN** no match is currently active in `gameStore`
- **WHEN** the user visits `/play`
- **THEN** an animated idle card is displayed with options to "Create Game" or "Join Game".

#### Scenario: Active match on Play route
- **GIVEN** a local or online match has commenced
- **WHEN** the user views `/play`
- **THEN** the full 3-column match layout (player cards, captures, move history, macroboard, and chat/actions) is rendered.

### Requirement: Web Create and Join Game View Parity
The web application SHALL provide wide, responsive `/create` and `/join` routes matching the desktop layout, including interactive private room code inputs, public room filters, and real-time multiplayer subscriptions.

#### Scenario: Browsing public rooms on Join page
- **GIVEN** open multiplayer rooms in Supabase
- **WHEN** the user visits `/join` in `apps/web`
- **THEN** the room list is populated and updates dynamically via real-time WebSocket/Supabase event subscriptions.
