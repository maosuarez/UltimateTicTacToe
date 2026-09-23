## MODIFIED Requirements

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

## ADDED Requirements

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
