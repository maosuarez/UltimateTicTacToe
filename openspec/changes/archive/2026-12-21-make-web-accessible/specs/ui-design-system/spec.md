# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
