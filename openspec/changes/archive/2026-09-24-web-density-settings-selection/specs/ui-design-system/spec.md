## MODIFIED Requirements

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

## ADDED Requirements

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
