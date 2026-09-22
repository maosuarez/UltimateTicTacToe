# UI & Design System Specification

## Purpose
Defines visual aesthetics, color palettes, responsive layouts, procedural audio feedback, and accessibility requirements for Ultimate Tic Tac Toe.

## Requirements

### Requirement: Dark-First Precision Design
The interface SHALL default to a dark theme designed for focus and low visual fatigue, using standardized color tokens:
- Primary Background: `#0f0f10` (`--color-bg-base`)
- Surface / Cards: `#18181b` (`--color-bg-surface`)
- Board Background: `#1c1c1f` (`--color-board-bg`)
- Player X Accent: `#ef4444` / `#3B82F6` (configurable)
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
Sound effects (piece placement, sub-board captures, victory fanfare, match alerts) SHALL be generated procedurally via the Web Audio API without requiring external audio asset files.

#### Scenario: Audio Volume Control
- **GIVEN** user changes volume in settings
- **WHEN** sliders for master, SFX, or ambient music are adjusted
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
