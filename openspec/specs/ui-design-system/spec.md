# UI & Design System Specification

## Purpose
Defines visual aesthetics, color palettes, responsive layouts, procedural audio feedback, and accessibility requirements for Ultimate Tic Tac Toe.

## Requirements

### Requirement: Dark-First Precision Design
The interface SHALL default to a dark theme designed for focus and low visual fatigue, using standardized color tokens:
- Primary Background: `#0f0f10` (`--color-bg-base`)
- Surface / Cards: `#18181b` (`--color-bg-surface`)
- Board Background: `#1c1c1f` (`--color-board-bg`)
- Player X Accent: `#ef4444` / `#3B82F6` (configurable and drives the master UI primary color)
- Player O Accent: `#3b82f6` / `#EF4444` (configurable)

#### Scenario: Sub-board and Cell States
- **GIVEN** an active sub-board during Player X's turn
- **WHEN** hovering over an empty cell
- **THEN** the cell highlights with Player X's accent color.
- **AND** inactive/locked sub-boards display dim muted borders without hover feedback.

### Requirement: Split Screen Responsive Layout
The match view SHALL maintain a split layout (60% Board area / 40% Control & Scoreboard panel) optimized for resolutions $\ge 1280\times 720$.

#### Scenario: Viewport Resize
- **GIVEN** desktop viewports varying from 1280x720 up to 4K
- **WHEN** the window is resized
- **THEN** the board scales proportionally without vertical clipping or horizontal scrollbars.

### Requirement: Procedural Web Audio Synthesis
Sound effects (piece placement, sub-board captures, victory fanfare, match alerts) SHALL be generated procedurally via the Web Audio API without requiring external audio asset files. No background music SHALL be synthesized.

#### Scenario: Audio Volume Control
- **GIVEN** user changes volume in settings
- **WHEN** sliders for master or SFX are adjusted
- **THEN** audio gain nodes update instantly via `audioService`.

### Requirement: Block Canvas Interface
The system SHALL provide an interactive "AI Laboratory" workspace featuring a draggable block canvas and a collapsible toolbox organized by category (Events, Sensors, Logic, Actions).

#### Scenario: Dropping a block on the canvas
- **GIVEN** the user is in the AI Laboratory
- **WHEN** the user drags a block from the toolbox and drops it onto the canvas
- **THEN** the block renders at the drop coordinates and can snap to compatible adjacent blocks.

### Requirement: Split Screen Real-time Testing
The Laboratory interface SHALL support a real-time testing layout displaying the block canvas alongside a live mini-match board.

#### Scenario: Running a test match
- **GIVEN** the AI Laboratory is open with an active AST
- **WHEN** the user clicks "Test Brain"
- **THEN** the mini-match board executes a simulated game where one side uses the current canvas logic, displaying moves as they happen.

### Requirement: Responsive Viewport Utilization and Central Alignment
The web application container layout SHALL utilize the full horizontal viewport budget (up to 1080px for wide forms and full width for 3-column match boards) without artificial column clamping, and standalone screens such as the authentication view SHALL be centered both horizontally and vertically.

#### Scenario: Centering authentication view
- **GIVEN** an unauthenticated web session
- **WHEN** the login and registration screen is rendered
- **THEN** the auth card is centered horizontally and vertically across the entire viewport without being constrained into an off-center or left-aligned column.

#### Scenario: Wide content view rendering
- **GIVEN** desktop and large tablet browser viewports
- **WHEN** viewing `/create`, `/join`, or `/settings`
- **THEN** the content occupies the full available width within a 1080px container constraint with multi-column grids.

### Requirement: Interactive Lobby Ping-Pong Idle Animation
The lobby idle state SHALL feature the signature CSS keyframe animation depicting animated X and O tokens passing a bouncing ping-pong ball back and forth.

#### Scenario: Waiting in an idle lobby
- **GIVEN** a user waiting on `/lobby` before a match begins
- **WHEN** the idle waiting card is displayed
- **THEN** the ping-pong ball bounce animation plays continuously between the blue X and red O avatars, respecting `prefers-reduced-motion` settings.

### Requirement: Cross-Platform MetaBoard and Mark Alignment
All mark components (`Mark`, `XMark`, `OMark`) and macroboard miniature previews (`MetaBoard`) SHALL maintain strict flexbox and SVG display alignment across all rendering targets, ensuring icons are vertically centered within cells without bottom clipping or squashing.

#### Scenario: Rendering sample MetaBoard in sidebar header
- **GIVEN** the sidebar header in `apps/web` or `apps/desktop`
- **WHEN** the 3x3 sample `MetaBoard` is rendered
- **THEN** every sub-board cell and SVG mark within it is centered, fills its allocated cell proportional to the specified size, and has zero baseline margin compression.

### Requirement: Cross-Platform Authentication UI Architecture
Authentication and session management UI components SHALL support a unified three-tab workflow (Sign In, Create Account, Guest Mode) across platforms with password strength meters, inline validation, and confirmation overlays for session termination.

#### Scenario: Sign-out confirmation dialog
- **GIVEN** a signed-in user clicking the sign-out button
- **WHEN** the sign-out action is triggered
- **THEN** a confirmation modal is shown with options to Cancel or confirm Sign Out, rather than immediately terminating the session without user confirmation.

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

### Requirement: Rigid 1:1 Board Grid Alignment and Symmetry
The Ultimate Tic Tac Toe board (`UltimateBoard`) and its child sub-boards (`SubBoard`) SHALL maintain a strict 1:1 square aspect ratio with uniform cell dimensions and consistent alignment across all supported resolutions and host containers (including match page, replay viewer, and laboratory mini-match).

#### Scenario: Rendering game board without visual drift or clipping
- **GIVEN** an active match or preview board in `GamePage`, `ReplayPage`, or `LabMiniMatch`
- **WHEN** the viewport or parent container resizes
- **THEN** all nine sub-boards and eighty-one cells maintain equal square dimensions with uniform grid gaps without vertical clipping or horizontal overflow.
- **AND** state indicators (such as active sub-board glows, hover states, and last-move outlines) use inset/box-sizing rules that prevent cell dimension distortion or sub-board shifting ("desfase").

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

### Requirement: Tournament Page Navigation
The Tournament page SHALL offer exactly two tabs: "Online Tournaments" and "Local Test Mode". The live view and final results of a local tournament SHALL render inside "Local Test Mode", replacing its setup while a run is in progress or finished, with an action to start a new local tournament.

#### Scenario: Running a local tournament
- **GIVEN** a user on "Local Test Mode" with 2 models selected and games-per-pairing 10
- **WHEN** the user starts the tournament
- **THEN** the same tab switches to the live view, and on completion shows the standings and replays, without any other tab appearing.

### Requirement: Series Length Configuration
The local tournament setup and the online "Create Tournament" dialog SHALL let the user choose the games per pairing (minimum 10, default 10), and SHALL show the resulting total number of games for the current number of entries. The create dialog SHALL also let the host set the absence timeout in minutes (default 5).

#### Scenario: Choosing a series length
- **GIVEN** the local setup with 4 models selected
- **WHEN** the user sets games per pairing to 20
- **THEN** the setup shows that 120 games will be played, and values below 10 cannot be submitted.

### Requirement: Tournament Host Console View
The online tournament panel SHALL include a per-participant progress section (see online-tournaments Host Console) and, for the host only, a "Run pending games of <participant>" button that is visible only while that participant is absent and has pending games.

#### Scenario: Takeover button visibility
- **GIVEN** the host viewing a participant who is not yet absent
- **WHEN** the console renders
- **THEN** the takeover button is not shown for that participant, and a hint states when it will become available.

### Requirement: Tournament View Info Panel
Each tournament (local run or online tournament) SHALL offer a "View info" panel with live charts of device CPU and RAM usage, engine metrics (time per move, games per minute, game duration per agent) and, for online tournaments, the same device metrics per participating device.

#### Scenario: Opening View info during an online tournament
- **GIVEN** a running online tournament with two devices playing
- **WHEN** a participant opens "View info"
- **THEN** CPU and RAM charts are shown for each device that published samples, and engine charts are shown per agent.

### Requirement: Spectator Replay Fallback
When no live move events are available for the pairing being watched, the spectator board SHALL show the most recently recorded game by replaying its stored move log, labelled as a replay.

#### Scenario: Live events unavailable
- **GIVEN** a tournament with one recorded game and no live bus events received
- **WHEN** the user opens the tournament panel
- **THEN** the board shows the final position of the recorded game, reachable move by move, with the label "Replay".

### Requirement: Web Desktop Promotion Banner Component
The design system SHALL specify a responsive desktop promotion banner component for the web interface, featuring surface card styling, gradient accents, feature discovery tags, platform detection badge, and clear primary/secondary call-to-action buttons.

#### Scenario: Responsive layout of desktop promotion card
- **GIVEN** desktop, tablet, or mobile browser viewports on the web Home page
- **WHEN** the desktop promotion banner is rendered
- **THEN** it formats the headline, feature list (Visual AI Builder, Local AI, Offline Tournaments), and CTA download button in a responsive layout adhering to dark-first color tokens without layout shifting or horizontal overflow.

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

### Requirement: Operating System Adaptive Keyboard Shortcuts
The match creation interface across desktop and web SHALL dynamically detect the client's host operating system to render platform-specific modifier symbols (`⌘` or `Cmd` on macOS; `Ctrl` on Windows and Linux).

#### Scenario: Rendering on macOS
- **GIVEN** a user running the application on macOS
- **WHEN** the match creation view is mounted
- **THEN** the primary action shortcut displays `⌘` / `Cmd` + `Enter`.

#### Scenario: Rendering on Windows or Linux
- **GIVEN** a user running the application on Windows or Linux
- **WHEN** the match creation view is mounted
- **THEN** the primary action shortcut displays `Ctrl` + `Enter`.

### Requirement: Interactive Shortcut Controls and Key Navigation
The application SHALL provide functional and accessible shortcut controls that execute actions and screen navigation via keyboard combinations or direct click interactions.

#### Scenario: Triggering match creation via shortcut
- **GIVEN** the match creation view with valid configuration parameters
- **WHEN** the user presses `Ctrl+Enter` (or `Cmd+Enter` on macOS) or clicks the shortcut badge in the panel
- **THEN** default browser event handling is prevented and the match is started or room created.

#### Scenario: Canceling match creation
- **GIVEN** the match creation view
- **WHEN** the user presses `Escape` or clicks the cancel shortcut badge
- **THEN** navigation returns to the home view.

#### Scenario: Suppressed shortcut when disabled
- **GIVEN** the match creation view where room creation is disabled (e.g. empty player name or blocked active match)
- **WHEN** the user presses the creation shortcut
- **THEN** no match or room is initiated.

### Requirement: Streamlined Creation View Without Legacy Templates
The match creation view SHALL exclude the legacy match template system ("My Templates" list, "Save as template" action, and related local storage items), maintaining a focused interface consisting only of Game Mode, AI Difficulty (desktop only), and Time Control settings.

#### Scenario: Viewing creation options
- **GIVEN** the user opens the Create Game view on web or desktop
- **WHEN** inspecting the sidebar and summary panel
- **THEN** only the configuration summary, action button, and functional shortcuts are rendered without any template cards or save-template controls.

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

### Requirement: Top-Level and Route-Level Error Boundaries
The user interface SHALL protect application views using React Error Boundaries at the application root and around major navigational route containers. Unhandled runtime errors within any subview (such as social views, modal dialogs, or match boards) SHALL be intercepted locally, preventing the entire application window from rendering a blank white screen, and SHALL display an accessible error fallback UI with user recovery actions.

#### Scenario: Catching runtime error in a navigational view
- **GIVEN** a user navigating to an application view whose child component encounters an unhandled runtime error during render or lifecycle execution
- **WHEN** the error is thrown
- **THEN** the route error boundary intercepts the exception, logs diagnostic details safely, and renders a localized fallback card with options to retry or navigate back to the main menu without terminating the global layout.

#### Scenario: User recovers from isolated view error
- **GIVEN** an error boundary displaying a localized fallback UI
- **WHEN** the user clicks "Reintentar" (Retry) or switches to an alternate navigation tab
- **THEN** the error boundary state is reset and normal application rendering resumes without requiring a full window reload.

### Requirement: Unified User Handle and Visible Identity Presentation
All visual UI surfaces displaying user identity—including the navigation header, user avatar labels, home greeting, match scoreboards, leaderboards, profile headers, and social rosters—SHALL present the user's handle (`username`) as their public name. The Account settings screen SHALL present a unified username control, preventing disparate or out-of-sync display names from appearing to the user.

#### Scenario: Greeting on Home screen
- **GIVEN** an authenticated user with username `maosuarez`
- **WHEN** viewing the Home screen
- **THEN** the greeting displays "Hello, maosuarez." matching the account username.

#### Scenario: Account settings identity control
- **GIVEN** an authenticated user viewing Account Settings
- **WHEN** inspecting their account identity fields
- **THEN** the account section presents the user's handle `@username` with inline edit capabilities, ensuring visible name and username cannot diverge.

#### Scenario: Navigation and social view identity
- **GIVEN** an authenticated user viewing their sidebar avatar or friends list
- **WHEN** user identity is rendered
- **THEN** their username is displayed as the primary name label across all views.

### Requirement: Dynamic Color Accent Propagation
The application SHALL propagate user-customized player colors across all visual tokens and surfaces without page reload in both desktop and web applications. Player X color maps to `--primary` (aliasing `--blue`), driving primary buttons, active navigation indicators, input focus rings, game X marks, and player avatar gradients. Player O color maps to `--red` (deriving `--red-hi` and `--red-dim`), driving opponent badges, red chips, game O marks, and player O avatar gradients. Neither platform SHALL rely on static hex fallbacks for user-facing accent elements.

#### Scenario: Changing Player X accent color
- **GIVEN** a user opens Settings > Appearance
- **WHEN** they select a new color for Player X
- **THEN** the CSS root properties `--primary`, `--primary-hi`, `--primary-dim`, `--blue`, and `--blue-hi` update immediately to reflect the chosen color.
- **AND** all primary buttons, active navigation indicators, and input focus rings adopt the new hue without requiring an application reload.

#### Scenario: Propagating Player X and Player O colors on web
- **GIVEN** a user is viewing the web application
- **WHEN** the user selects a new color for Player X or Player O in Settings
- **THEN** `document.documentElement.style` updates `--primary`, `--blue`, and `--red` token suites immediately
- **AND** active navigation items, buttons, marks on the board, overview progress bars, and match player card avatar gradients reflect the selected colors without page refresh.

#### Scenario: Persisted color preferences upon reload on web
- **GIVEN** a user who previously selected custom colors for Player X and Player O
- **WHEN** the user reloads or opens a new session on web
- **THEN** the web application rehydrates the saved color settings from local storage
- **AND** applies the customized token suites to the root element at startup.

### Requirement: Functional Interface Spacing Density
The application SHALL provide functional UI density modes (`compact`, `comfortable`, `spacious`) applied through the root `data-density` attribute, adjusting padding, gaps, row heights, and layout spacing across components in both desktop and web applications. Web components SHALL consume CSS density tokens (`--density-gap`, `--density-pad`, `--density-item-py`, `--density-btn-py`) rather than hardcoded dimensions, ensuring the selected density scales the entire interface uniformly.

#### Scenario: Applying compact density
- **GIVEN** the user selects "Compact" density in Settings > Appearance
- **WHEN** the view updates
- **THEN** navigation item heights, table row paddings, and card gaps reduce to maximize screen information density.

#### Scenario: Applying spacious density
- **GIVEN** the user selects "Spacious" density in Settings > Appearance
- **WHEN** the view updates
- **THEN** padding and element margins expand to provide a more relaxed layout with increased whitespace.

#### Scenario: Applying comfortable density by default
- **GIVEN** a new web user session without custom density preference
- **WHEN** the application loads
- **THEN** `data-density` defaults to "comfortable" with balanced spacing tokens.

### Requirement: Accessibility Motion Suppression and Linear Simplification
When the user enables the `reduceMotion` setting or when the system detects `prefers-reduced-motion: reduce`, the application SHALL suppress all continuous looping animations (including the floating mosquito in the friends list), disable pulsing rings and spin effects, and eliminate transformation hops on hover.

#### Scenario: Disabling decorative animations in friends list
- **GIVEN** a user with zero online friends and `reduceMotion` enabled
- **WHEN** the friends section in the sidebar is rendered
- **THEN** the placeholder mosquito icon is displayed statically without running the `mosquito-fly` continuous animation.

#### Scenario: Eliminating button and card motion
- **GIVEN** `reduceMotion` is active
- **WHEN** hovering over interactive mode cards, buttons, or board elements
- **THEN** translate offsets and scale transitions are bypassed immediately.

### Requirement: Application Statusbar Version and Shortcuts Discovery
The desktop application statusbar footer SHALL dynamically render the installed application version from the runtime package and environment rather than a static string, and SHALL provide an interactive keyboard shortcuts pill that displays an on-screen guide overlay for 10 seconds.

#### Scenario: Dynamic version display in statusbar
- **GIVEN** the desktop application is running version 0.4.0
- **WHEN** inspecting the statusbar footer
- **THEN** the version badge displays `v0.4.0` dynamically retrieved from `@tauri-apps/api/app`.

#### Scenario: Triggering shortcuts guide overlay
- **GIVEN** the user is viewing any screen
- **WHEN** the user clicks the statusbar `? shortcuts` pill or presses `?` (Shift + /)
- **THEN** a floating shortcut cheat-sheet appears showing navigation hotkeys.
- **AND** the guide automatically dismisses after 10 seconds of inactivity, or immediately upon pressing `Escape` or executing a shortcut.

### Requirement: Global Screen Navigation Shortcuts
The application SHALL provide global keyboard shortcuts to quickly navigate between primary views when keyboard focus is outside text inputs and form fields.

#### Scenario: Navigating between screens with hotkeys
- **GIVEN** the user is on the Home screen and focus is not inside an input
- **WHEN** the user presses `P` or `Alt+2`
- **THEN** the application navigates immediately to the Play screen.

#### Scenario: Shortcuts suppressed inside text inputs
- **GIVEN** the user is typing in a room code or username input
- **WHEN** they type characters assigned to shortcuts (such as `h`, `p`, `c`)
- **THEN** the characters are entered into the input field and no screen navigation occurs.

### Requirement: Standardized Game Result Modal Surface and Theming
The game result modal displayed upon match completion SHALL render with a solid, fully opaque card background utilizing design system tokens (`--surface` or `--card`) and an outcome-specific ambient radial glow (`--green` for victory, `--red` for defeat, `--text-3` for draw), ensuring high contrast, crisp typography, and zero unwanted background translucency across both dark and light themes.

#### Scenario: Rendering in Dark Theme
- **GIVEN** a completed match in dark theme mode
- **WHEN** the game result modal is displayed
- **THEN** the modal container renders an opaque surface using `--surface` or `--card` with `var(--border)` and `var(--shadow-lg)` elevation
- **AND** the underlying board contents do not bleed through the modal card body.

#### Scenario: Rendering in Light Theme
- **GIVEN** a completed match in light theme mode
- **WHEN** the game result modal is displayed
- **THEN** the modal container renders an opaque light surface (`#FFFFFF`) with dark readable text (`#09090B`)
- **AND** the backdrop overlay dims or blurs the background without degrading modal text contrast.

### Requirement: Cross-Mode Outcome Resolution and Presentation
The game result modal SHALL determine and render outcome indicators (title, icon, subtitle) accurately based on the match mode and the local viewer's perspective:
1. In `ai` (or `custom_agent`) mode: The modal SHALL display "Victory" (🏆) when the human player wins, "Defeat" (💀) when the AI bot wins, or "Draw" (🤝) on a tie.
2. In `online` mode: The modal SHALL display "Victory" or "Defeat" evaluated against the viewer's assigned side (`mySide`), along with the termination reason (Grid Victory, Resignation, Timeout, Disconnection).
3. In `local` mode: The modal SHALL present a neutral or champion-announcement header identifying the winning player ("Player X Won" / "Player O Won") or "Draw", highlighting the victorious side's avatar card.

#### Scenario: Human player defeated by AI bot
- **GIVEN** a match against the AI bot where the bot claims three macroboard sub-boards in a row
- **WHEN** the match concludes
- **THEN** the modal opens with the "Defeat" state (💀 icon, red accent glow)
- **AND** the AI player card is marked with the WINNER badge.

#### Scenario: Human player victorious against AI bot
- **GIVEN** a match against the AI bot where the human player wins the macroboard
- **WHEN** the match concludes
- **THEN** the modal opens with the "Victory" state (🏆 icon, green accent glow)
- **AND** the human player card is marked with the WINNER badge.

#### Scenario: Online match conclusion
- **GIVEN** an online ranked or casual match
- **WHEN** the game concludes by resignation, grid victory, or timeout
- **THEN** the viewer whose side won sees "Victory" while the losing viewer sees "Defeat"
- **AND** the termination reason is explicitly displayed in the subtitle.

#### Scenario: Local pass-and-play match conclusion
- **GIVEN** a local match played on a single shared screen
- **WHEN** one player wins the macroboard
- **THEN** the modal header indicates the winning player side without assuming single-viewer victory framing
- **AND** both players' board capture counts and match statistics are displayed.

#### Scenario: Match ends in a draw
- **GIVEN** an active match in any mode
- **WHEN** all sub-boards are resolved with no macroboard line or grid moves are exhausted
- **THEN** the modal displays "Draw" (🤝 icon, neutral accent glow) and shows capture counts for both players.

### Requirement: Cross-Platform Match End Parity
Both the desktop native application and the web application SHALL present the unified result modal upon game completion, displaying identical match metrics (total moves, boards captured by X, boards captured by O, and elapsed match duration) and context-aware action buttons (Rematch, View Replay, and Home). After an online match, Rematch SHALL ask the rival and the modal SHALL show the state of the request.

#### Scenario: Web application match completion
- **GIVEN** a user playing on `apps/web`
- **WHEN** a match concludes in either local or online mode
- **THEN** the full result modal is rendered with player avatars, statistics grid, and rematch/home controls
- **AND** dismissing the modal or clicking outside closes it cleanly.

#### Scenario: Rival asks after the modal was closed
- **GIVEN** a finished online match whose result modal was closed
- **WHEN** the rival asks for a rematch
- **THEN** the modal opens again with Accept rematch

### Requirement: Dynamic Game Navigation State Lifecycle
The primary sidebar navigation in desktop and web applications SHALL dynamically reflect the active game lifecycle context, displaying only the valid next actions to avoid clutter and inconsistent navigation state:
1. **Waiting in Lobby**: When a player is waiting in an online lobby before match start (`phase === 'lobby'`), the primary game navigation items SHALL show only `Home` and `Current Lobby`. Redundant entry points (`Create Game`, `Join Game`, and `Play`) SHALL be hidden.
2. **Active Game in Progress**: When a match is actively underway (`isActive === true` and winner not decided), the primary game navigation items SHALL show only `Home` and `Play`. Redundant entry points (`Create Game`, `Join Game`, and `Current Lobby`) SHALL be hidden.
3. **Match Concluded on Game Screen**: When a match concludes (`gameWinner !== null`) and the player remains on the game screen reviewing the final result, the `Play` item SHALL remain accessible to view the finished board and result modal.
4. **Navigating Away from Concluded Match**: When the match is concluded and the player navigates away from the game view (e.g., clicking `Home`, `Profile`, or the Home action on the result modal), the concluded match session SHALL be terminated and reset, cleanly restoring the sidebar navigation to the idle state showing `Create Game` and `Join Game`, while hiding `Play` and `Current Lobby`.

#### Scenario: Navigating to Home after Match Completion
- **GIVEN** a player has just finished an online, local, or AI match and sees the result banner / modal on the game screen
- **WHEN** the player clicks "Home" or navigates to another screen
- **THEN** the finished match session is cleaned up and reset, and the sidebar immediately updates to show only "Create Game" and "Join Game" (alongside "Home"), without lingering "Play" or "Current Lobby" options.

#### Scenario: Waiting for Opponent in Lobby
- **GIVEN** a player has created or joined a multiplayer room and is in the lobby phase
- **WHEN** inspecting the sidebar navigation
- **THEN** the navigation displays "Home" and "Current Lobby", while "Create Game", "Join Game", and "Play" are hidden.

#### Scenario: Active Match Play
- **GIVEN** a match begins with an opponent or AI
- **WHEN** inspecting the sidebar navigation during gameplay
- **THEN** the navigation displays "Home" and "Play", while "Create Game", "Join Game", and "Current Lobby" are hidden.

### Requirement: Cross-Platform Light and Dark Theme Support
The system SHALL provide dynamic theme switching between dark, light, and system modes across both desktop and web platforms. When light theme is active (either explicitly selected or inferred from the system `prefers-color-scheme` when set to `system`), the application SHALL apply `data-theme="light"` to the root `<html>` element, activating standardized light tokens (`--bg: #F4F4F5`, `--surface: #FFFFFF`, `--surface-2: #F9F9FA`, `--card: #FFFFFF`, `--card-hi: #F1F1F3`, `--border: #E4E4E7`, `--border-hi: #D4D4D8`, `--text: #09090B`, `--text-2: #52525B`, `--text-3: #63636B`, `--overlay: rgba(255,255,255,.72)`). All views (Home, Play, Create, Join, Lobby, Settings, Achievements, Friends, Ranking, Replays, Profile, Account) SHALL adapt cleanly without hardcoded dark backgrounds or unreadable text.

#### Scenario: User selects Light theme in web settings
- **GIVEN** a user on the web application viewing `/settings`
- **WHEN** the user selects the "Light" theme option
- **THEN** `settingsStore` updates `theme` to `'light'`
- **AND** `useSettingsDomSync` sets `data-theme="light"` on `document.documentElement`
- **AND** all visible UI surfaces, navigation items, cards, inputs, and text immediately reflect the light theme color palette.

#### Scenario: User selects System theme with light OS preference
- **GIVEN** a user whose operating system is set to light mode
- **WHEN** the user selects "System" in the theme settings on web
- **THEN** `useSettingsDomSync` detects `prefers-color-scheme: light`
- **AND** sets `data-theme="light"` on `document.documentElement`.
- **AND** when the operating system switches to dark mode, the document updates to `data-theme="dark"` dynamically.

#### Scenario: Consistent view rendering in Light Theme
- **GIVEN** `data-theme="light"` is active on the web application
- **WHEN** navigating across all web views (Home, Play, Create, Join, Lobby, Settings, Achievements, Friends, Ranking, Replays, Profile, Account)
- **THEN** backgrounds render with light tokens (`--bg`, `--surface`, `--card`), borders maintain subtle contrast (`--border`), text is dark and legible (`--text`, `--text-2`), and game pieces/marks retain their vibrant accent colors (`--blue`, `--red`).

### Requirement: Visual Contrast and Affordance for Selected Configuration Options
The application SHALL provide unambiguous visual distinction between selected and unselected states in segmented option buttons, toggles, and configuration pickers across both light and dark themes. The active (selected) option SHALL display a prominent, high-contrast state (strong contrasting fill, crisp border, and prominent typography), while unselected options SHALL display a neutral, subdued state with muted text and subtle or transparent background. Unselected option buttons SHALL NOT render with saturated primary accent colors.

#### Scenario: Selected option button in Settings
- **GIVEN** the user is on the Settings page viewing Theme, Density, or Language options
- **WHEN** an option is selected (e.g., Theme: "Dark" or Density: "Compact")
- **THEN** the selected button displays a prominent, high-contrast active state
- **AND** the non-selected buttons display a neutral, muted background without primary blue or saturated accent fills.

#### Scenario: Player color swatch selection
- **GIVEN** the user selects a color swatch for Player X or Player O in Settings
- **WHEN** the selection changes
- **THEN** the chosen swatch displays a distinct selection indicator (contrasting border ring) that remains clearly visible in both light and dark themes
- **AND** non-selected swatches display no active ring.

### Requirement: Player and Bot Avatar System
Desktop, web and mobile SHALL draw the same avatar for an account in every view that shows a player (matches, results, lobby, chat, friends, ranking, history, profile and navigation). The avatar SHALL be, in this order: the figure the account chose, the photo of its Google or GitHub sign-in, or a starting figure derived only from the account id. The shared catalog SHALL offer 24 player figures and SHALL keep drawing retired figures for the accounts that chose one. Bots SHALL have their own illustrations. A player without an account SHALL be shown with sanitized initials.

#### Scenario: Same avatar in every app
- **GIVEN** an account that chose a figure in one app
- **WHEN** the account, a friend or a rival opens a view with that player in any app
- **THEN** that figure is shown.

#### Scenario: Account that never chose an avatar
- **GIVEN** an account without a saved avatar
- **WHEN** it is shown on any device or app
- **THEN** it has one of the 24 figures, always the same one.

#### Scenario: Selecting an avatar preset in Profile
- **GIVEN** a signed-in user on their Profile in desktop, web or mobile
- **WHEN** the user selects a figure from the catalog
- **THEN** it is saved in the account
- **AND** the views of that app show it from then on.

#### Scenario: Pictures from other addresses
- **GIVEN** a saved avatar that is an address outside the Google and GitHub photo servers
- **WHEN** the avatar renders
- **THEN** the address is not requested and the starting figure of the account is shown
- **AND** the picker offers no way to enter an address.

#### Scenario: Displaying bot avatar for Strategist
- **GIVEN** an active match against AI bot `Strategist (Hard)`
- **WHEN** the player card or match avatar renders
- **THEN** the avatar displays a dedicated robot/AI illustration instead of raw text initials `"S("`.

#### Scenario: Displaying bot avatars across difficulty tiers
- **GIVEN** an AI game with any difficulty tier (`easy`, `med`, `hard`, or custom agent)
- **WHEN** the opponent avatar renders in game or result
- **THEN** the avatar displays the corresponding bot illustration, never raw initials.

#### Scenario: Sanitized initials fallback for names with punctuation
- **GIVEN** a player without an account whose name contains punctuation (e.g. `Alex [PRO]`)
- **WHEN** the initials render on web or desktop
- **THEN** they contain only letters or digits (e.g. `AP`).

#### Scenario: Graceful fallback on broken avatar image
- **GIVEN** an account whose photo cannot be loaded
- **WHEN** the image fails in a list or in the profile
- **THEN** the starting figure of the account is shown, with no broken image icon.

### Requirement: Canonical Authentication Brand Header Copy
Every screen that renders the brand header (logo tile with the title "Ultimate" and a caption beneath it) on desktop, web and mobile SHALL display the caption exactly as "Tic Tac Toe", with no suffix, tagline or subtitle appended (in particular, never "— the meta-game"). The caption is a brand name and SHALL NOT be translated.

#### Scenario: Desktop login brand header
- **GIVEN** an unauthenticated desktop session
- **WHEN** the login screen is rendered
- **THEN** the brand header shows "Ultimate" with the caption "Tic Tac Toe" and no additional tagline.

#### Scenario: Web authentication screens brand header
- **GIVEN** a web session
- **WHEN** the login, account, email-confirmed or reset-password screen is rendered
- **THEN** the brand header caption reads exactly "Tic Tac Toe" and the text "the meta-game" does not appear.

#### Scenario: Mobile login brand header
- **GIVEN** an unauthenticated mobile session
- **WHEN** the login screen is rendered
- **THEN** the brand header caption reads exactly "Tic Tac Toe", matching desktop and web.

#### Scenario: Caption is locale-independent
- **GIVEN** the user has selected a non-English interface language
- **WHEN** any authentication screen with the brand header is rendered
- **THEN** the caption still reads "Tic Tac Toe".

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

### Requirement: Keyboard and Screen Reader Play
The web board SHALL be fully playable with a keyboard. Each cell SHALL expose its position and content to assistive technology, focus SHALL be visible, and moves, the required sub-board, captures and the result SHALL be announced.

#### Scenario: Playing a move with the keyboard
- **GIVEN** a local match where the player may move
- **WHEN** they move focus to an empty allowed cell with the arrow keys and press Enter
- **THEN** the move is played and announced together with the next required sub-board

#### Scenario: Cell that cannot be played
- **GIVEN** focus is on an occupied cell or outside the required sub-board
- **WHEN** the player presses Enter
- **THEN** no move is made and the cell is exposed as unavailable

### Requirement: Accessible Web Controls
Every interactive web control SHALL be reachable and operable with a keyboard and SHALL expose a name, role and state. Dialogs SHALL keep focus inside while open and return it to the control that opened them.

#### Scenario: Changing a setting with the keyboard
- **GIVEN** the settings page
- **WHEN** the user focuses a switch and presses Space
- **THEN** the setting changes and its new state is exposed

#### Scenario: Closing a dialog
- **GIVEN** an open dialog
- **WHEN** the user presses Escape
- **THEN** the dialog closes and focus returns to the control that opened it

### Requirement: Minimum Text Contrast
Text and text on filled controls in the web application SHALL have a contrast ratio of at least 4.5:1, or 3:1 for large text, in the dark and light themes and with every selectable player color.

#### Scenario: Automated contrast check
- **GIVEN** any web route in the dark or light theme
- **WHEN** an automated WCAG AA contrast check runs
- **THEN** no violations are reported

### Requirement: Rating Change in the Match Result
After a rated match, the result window SHALL show the rating change stored by the server and the player's new rating. While the value is loading it SHALL NOT show an estimate. Screens shown before a match SHALL NOT promise a fixed number of points.

#### Scenario: Rated win
- **GIVEN** a player who gained 24 points and is now at 1024
- **WHEN** the result window shows the stored result
- **THEN** it shows +24 and 1024

#### Scenario: Unrated match
- **GIVEN** a match that does not affect ratings
- **WHEN** the result window opens
- **THEN** it says the match was not rated and shows no change

### Requirement: No Names Derived From Email
No application SHALL show, send or store a player name built from an email address. Signed-in players SHALL appear by their profile username. While the profile is loading, the application SHALL show a neutral placeholder and SHALL NOT create or join a room.

#### Scenario: Hosting a public room
- **GIVEN** a player with username `nova` and an email that starts with `jane.doe`
- **WHEN** they create a public room
- **THEN** the room list, the lobby and the match show `nova`, and no message or stored row contains `jane.doe`

#### Scenario: Profile not loaded yet
- **GIVEN** a signed-in player whose profile is still loading
- **WHEN** they open the Create page
- **THEN** creating an online room is unavailable until the username is known

### Requirement: Defined Design Tokens Only
Web and desktop SHALL only use CSS variables that are defined, and dialogs SHALL have an opaque surface background in every theme. An automated test SHALL fail when an undefined variable is used.

#### Scenario: Resign dialog in the light theme
- **GIVEN** the desktop app in the light theme during a match
- **WHEN** the player presses Resign
- **THEN** the dialog has a solid light background, and its title, text and both buttons are readable

#### Scenario: Undefined variable
- **GIVEN** a component that uses a variable no stylesheet defines
- **WHEN** the tests run
- **THEN** they fail and name the variable and the file

### Requirement: Themed Locked Boards
Locked sub-boards on web and desktop SHALL use a color defined for the current theme, so that their marks stay readable and the allowed sub-board is clearly distinguished.

#### Scenario: Locked boards in the light theme
- **GIVEN** a game in the light theme where only one sub-board may be played
- **WHEN** the board is shown
- **THEN** the other sub-boards look inactive but remain light, with readable marks

### Requirement: Independent Warning Color
Warning and destructive controls SHALL use their own color, which SHALL NOT change when a player color is customized.

#### Scenario: Custom color for Player O
- **GIVEN** a user who changes the Player O color to green
- **WHEN** the match screen is shown
- **THEN** Player O's marks are green and the Resign button keeps the warning color

### Requirement: Recognizable Control States
Disabled controls SHALL look different from enabled ones, and the selected option in a group SHALL be recognizable in both themes, on web and desktop.

#### Scenario: Lobby with one player
- **GIVEN** a desktop lobby with one of two players
- **WHEN** the host sees Start Match
- **THEN** the button looks disabled

### Requirement: Engaging Empty States
When a screen has no data yet, web, desktop and mobile SHALL show an illustration based on the game board and marks, a title, a sentence that explains what will appear there, and at least one working action that leads to it. Screens without the space SHALL use a compact form.

#### Scenario: No saved replays
- **GIVEN** a signed-in player without saved replays on web or desktop
- **WHEN** they open Saved Replays
- **THEN** an animated mini board, a short explanation and a Play a game action are shown

#### Scenario: No friends
- **GIVEN** a signed-in player without friends
- **WHEN** they open Friends
- **THEN** the illustration is shown with an Add friend action, and suggested players are shown when there are any

#### Scenario: No public games
- **GIVEN** no public room is open
- **WHEN** a player opens the public games list
- **THEN** the illustration is shown with a Create a public game action, without empty table headers

#### Scenario: A room appears
- **GIVEN** the public games empty state is shown
- **WHEN** another player opens a public room
- **THEN** the room replaces the empty state without a reload

### Requirement: Distinct Empty, Filtered and Failed States
Screens with lists SHALL distinguish between no data yet, no results for the current search or filter, and a failed request. Filtered lists SHALL offer to clear the filter, and failed requests SHALL offer a retry.

#### Scenario: Filter without results
- **GIVEN** open public rooms, none of which is Blitz
- **WHEN** the player selects the Blitz filter
- **THEN** the list says that no room matches and offers to clear the filter

#### Scenario: Request fails
- **GIVEN** the list of public rooms cannot be loaded
- **WHEN** the player opens the public games list
- **THEN** an error with Retry is shown instead of the empty state

### Requirement: Calm Empty State Motion
Empty state illustrations SHALL stay still when reduced motion is active, SHALL use the theme and player colors, and SHALL be ignored by screen readers.

#### Scenario: Reduced motion
- **GIVEN** a user with reduced motion turned on
- **WHEN** any empty state is shown
- **THEN** its illustration is a still image and all texts and actions are available
