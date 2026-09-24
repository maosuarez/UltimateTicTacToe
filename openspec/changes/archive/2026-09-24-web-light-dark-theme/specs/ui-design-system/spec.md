## ADDED Requirements

### Requirement: Cross-Platform Light and Dark Theme Support
The system SHALL provide dynamic theme switching between dark, light, and system modes across both desktop and web platforms. When light theme is active (either explicitly selected or inferred from the system `prefers-color-scheme` when set to `system`), the application SHALL apply `data-theme="light"` to the root `<html>` element, activating standardized light tokens (`--bg: #F4F4F5`, `--surface: #FFFFFF`, `--surface-2: #F9F9FA`, `--card: #FFFFFF`, `--card-hi: #F1F1F3`, `--border: #E4E4E7`, `--border-hi: #D4D4D8`, `--text: #09090B`, `--text-2: #52525B`, `--text-3: #A1A1AA`, `--overlay: rgba(255,255,255,.72)`). All views (Home, Play, Create, Join, Lobby, Settings, Achievements, Friends, Ranking, Replays, Profile, Account) SHALL adapt cleanly without hardcoded dark backgrounds or unreadable text.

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
