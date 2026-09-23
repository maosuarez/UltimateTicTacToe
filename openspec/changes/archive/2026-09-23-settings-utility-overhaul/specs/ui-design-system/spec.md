## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Application Master Accent Theming Driven by Player X
The application primary theme tokens (`--primary`, `--primary-hi`, `--primary-dim`, `--blue`, and associated interaction highlights) SHALL dynamically update to match the user's selected Player X color (`colorX`), propagating across primary action buttons (`.btn.primary`), active sidebar items, focus rings, hover borders, and accent gradients.

#### Scenario: Changing Player X accent color
- **GIVEN** a user opens Settings > Appearance
- **WHEN** they select a new color for Player X
- **THEN** the CSS root properties `--primary`, `--primary-hi`, `--primary-dim`, `--blue`, and `--blue-hi` update immediately to reflect the chosen color.
- **AND** all primary buttons, active navigation indicators, and input focus rings adopt the new hue without requiring an application reload.

### Requirement: Functional Interface Spacing Density
The application SHALL provide functional UI density modes (`compact`, `comfortable`, `spacious`) applied through the root `data-density` attribute, adjusting padding, gaps, row heights, and layout spacing across components.

#### Scenario: Applying compact density
- **GIVEN** the user selects "Compact" density in Settings > Appearance
- **WHEN** the view updates
- **THEN** navigation item heights, table row paddings, and card gaps reduce to maximize screen information density.

#### Scenario: Applying spacious density
- **GIVEN** the user selects "Spacious" density in Settings > Appearance
- **WHEN** the view updates
- **THEN** padding and element margins expand to provide a more relaxed layout with increased whitespace.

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
