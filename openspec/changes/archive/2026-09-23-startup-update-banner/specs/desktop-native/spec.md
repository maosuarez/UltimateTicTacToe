## ADDED Requirements

### Requirement: Automated Startup Update Check and Discovery
The desktop application SHALL perform an asynchronous, non-blocking check for new software releases upon application launch without impeding user navigation or local gameplay.

#### Scenario: Application startup with a newer version available
- **GIVEN** the desktop application has initialized its root view
- **AND** a newer version exists on the update manifest endpoint
- **WHEN** the startup update verification routine completes
- **THEN** the system marks an update as available, storing the new version identifier and release changelog notes in memory.

#### Scenario: Application startup when running the latest version
- **GIVEN** the desktop application has initialized its root view
- **AND** the installed application version matches or exceeds the latest published version
- **WHEN** the startup update verification routine completes
- **THEN** the system marks the update state as up-to-date and suppresses any update alerts or banners.

#### Scenario: Application startup without network connectivity
- **GIVEN** the desktop application initializes without an active internet connection or the manifest endpoint is unreachable
- **WHEN** the startup update verification fails
- **THEN** the application suppresses intrusive error alerts, continues standard offline operation, and records the failure silently in local diagnostic logs.

### Requirement: Startup Update Notification Banner and Changelog Presentation
When an update is detected upon startup, the system SHALL display a prominent, non-modal banner at the top of the interface notifying the user that an update is available and recommending installation for optimal performance, along with a concise description of what changed in the version.

#### Scenario: Displaying update banner with release changelog
- **GIVEN** an update is confirmed available on startup
- **WHEN** the root layout renders the main screen
- **THEN** a banner is presented stating that a new version is available to ensure optimal performance
- **AND** the banner displays the new version tag alongside a concise summary of changes extracted from the release notes
- **AND** the banner provides an action to execute the update and an option to dismiss the banner for the current session.

#### Scenario: Dismissing update banner for current session
- **GIVEN** the update banner is visible on screen
- **WHEN** the user selects the dismiss action
- **THEN** the banner is hidden for the remainder of the session without blocking access to Settings > Application where the update remains accessible.

### Requirement: Frictionless One-Click Desktop Update and Relaunch
The desktop application SHALL provide a single-click update flow from the banner that downloads the signed binary payload, reflects download progress visually, installs the update in-place, and restarts the application automatically.

#### Scenario: User initiates one-click update from banner
- **GIVEN** the update banner is displayed with an available update
- **WHEN** the user clicks the update action
- **THEN** the application transitions the banner into a downloading state displaying real-time percentage progress
- **AND** upon successful download and installation verification, the application automatically relaunches into the newly installed version.

#### Scenario: Handling update download failure
- **GIVEN** the user initiated an update download
- **WHEN** the download or signature verification encounters an error
- **THEN** the banner transitions to an error state with a descriptive message and an option to retry or check Settings.
