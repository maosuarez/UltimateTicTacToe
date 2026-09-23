## ADDED Requirements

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
The match creation view SHALL provide functional and accessible shortcut controls that execute actions via keyboard combinations or direct click interactions.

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
