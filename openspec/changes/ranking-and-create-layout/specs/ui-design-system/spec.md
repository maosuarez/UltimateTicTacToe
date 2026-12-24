## ADDED Requirements

### Requirement: Single Column Ranking and Match Creation
Global Ranking SHALL center the podium above a full-width list. Create Game SHALL show, in one centered column, both players with the terms of the match, the modes, their options and the way to start, which SHALL stay in view while the options scroll.

#### Scenario: Options taller than the window
- **GIVEN** the Create Game view in Against AI on a 1280x720 window
- **WHEN** the options do not fit
- **THEN** the button that starts the match is visible without scrolling

## MODIFIED Requirements

### Requirement: Interactive Shortcut Controls and Key Navigation
The application SHALL provide functional and accessible shortcut controls that execute actions and screen navigation via keyboard combinations or direct click interactions.

#### Scenario: Triggering match creation via shortcut
- **GIVEN** the match creation view with valid configuration parameters
- **WHEN** the user presses `Ctrl+Enter` (or `Cmd+Enter` on macOS) or clicks the main button, which carries the shortcut badge
- **THEN** default browser event handling is prevented and the match is started or room created.

#### Scenario: Canceling match creation
- **GIVEN** the match creation view
- **WHEN** the user presses `Escape` or clicks the back button
- **THEN** navigation returns to the home view.

#### Scenario: Suppressed shortcut when disabled
- **GIVEN** the match creation view where room creation is disabled (e.g. empty player name or blocked active match)
- **WHEN** the user presses the creation shortcut
- **THEN** no match or room is initiated.

### Requirement: Streamlined Creation View Without Legacy Templates
The match creation view SHALL exclude the legacy match template system ("My Templates" list, "Save as template" action, and related local storage items), maintaining a focused interface consisting only of Game Mode, AI Difficulty (desktop only), and Time Control settings.

#### Scenario: Viewing creation options
- **GIVEN** the user opens the Create Game view on web or desktop
- **WHEN** inspecting the options
- **THEN** only both players, the configuration options and the action buttons are rendered without any template cards or save-template controls.
