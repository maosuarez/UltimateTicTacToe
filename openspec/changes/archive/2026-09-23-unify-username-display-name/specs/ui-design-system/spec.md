## ADDED Requirements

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
