## MODIFIED Requirements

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
