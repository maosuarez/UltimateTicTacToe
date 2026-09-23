## MODIFIED Requirements

### Requirement: Desktop Installation Promotion and Feature Discovery Banner
The web application Home view SHALL display a prominent promotion card showcasing the desktop application and its exclusive features (Visual AI Builder, local Minimax/MCTS AI opponents, zero-latency offline play, and local tournaments). The banner SHALL detect the visitor's operating system to offer a direct one-click download of the latest release artifact, prioritizing compressed packages over raw uncompressed executables, with a secondary option to view all platforms.

#### Scenario: Detected OS direct download on web home
- **GIVEN** a visitor on a supported operating system (Windows, macOS, Linux) visiting the web Home page
- **WHEN** the desktop promotion banner is displayed
- **THEN** it highlights the visitor's detected OS with a direct download button for the latest release, along with the version number.
- **AND** for Windows it delivers a compressed `.zip` package containing the installer to prevent browser download blocking.

#### Scenario: Desktop-exclusive feature discovery showcase
- **GIVEN** a web user viewing the desktop promotion card
- **WHEN** reviewing the banner
- **THEN** it displays feature pills highlighting desktop capabilities (Visual AI Builder, Local AI Opponents, Zero-latency Offline Play) and provides a link to browse all download targets in `/settings`.

## ADDED Requirements

### Requirement: Compressed Desktop Distribution Packages
The web application download endpoints and release distribution pipeline SHALL package and deliver desktop application installers inside compressed archive files (`.zip` for Windows, compressed archives for supported platforms) as direct download targets to prevent modern web browsers from blocking or flagging unsigned binaries.

#### Scenario: Windows direct download resolution
- **GIVEN** a release contains both a compressed `.zip` bundle and a raw `.exe` setup file
- **WHEN** `/api/latest-release` resolves the available download targets
- **THEN** it maps the Windows platform target exclusively to the `.zip` archive URL and suppresses the raw `.exe` from the primary direct-download list.

#### Scenario: macOS and Linux direct download resolution
- **GIVEN** a release contains `.dmg.zip`, `.deb.tar.gz`, and `.AppImage.tar.gz` alongside the raw `.dmg`, `.deb`, and `.AppImage`
- **WHEN** `/api/latest-release` resolves the available download targets
- **THEN** it offers only the compressed archives for macOS and Linux, while the raw files remain in the release for the updater.

#### Scenario: Settings Application platform download list
- **GIVEN** a user navigates to `/settings` under the Application section in `apps/web`
- **WHEN** inspecting available platform download options
- **THEN** the download links provide compressed installation packages (`.zip` for Windows, disk image or archive for macOS, deb/archive for Linux) with corresponding accurate file sizes.
