## MODIFIED Requirements

### Requirement: Desktop Installation Promotion and Feature Discovery Banner
The web application Home view SHALL display a prominent promotion card showcasing the desktop application and the features the web version lacks (Visual AI Builder, local Minimax/MCTS AI opponents, zero-latency offline play, and local tournaments). The banner SHALL detect the visitor's operating system to offer a direct one-click download of the latest release artifact, prioritizing compressed packages over raw uncompressed executables, with a secondary option to view all platforms. Every desktop download link in the web application, in the banner and in the all-platforms list, SHALL record an anonymous download event when clicked, as defined by the `admin-console` capability, without delaying the download.

#### Scenario: Detected OS direct download on web home
- **GIVEN** a visitor on a supported operating system (Windows, macOS, Linux) visiting the web Home page
- **WHEN** the desktop promotion banner is displayed
- **THEN** it highlights the visitor's detected OS with a direct download button for the latest release, along with the version number.
- **AND** for Windows it delivers a compressed `.zip` package containing the installer to prevent browser download blocking.

#### Scenario: Desktop-exclusive feature discovery showcase
- **GIVEN** a web user viewing the desktop promotion card
- **WHEN** reviewing the banner
- **THEN** it displays feature pills highlighting desktop capabilities (Visual AI Builder, Local AI Opponents, Zero-latency Offline Play) and provides a link to browse all download targets in `/settings`.

#### Scenario: Download click is recorded
- **GIVEN** a visitor on the web Home page or on the all-platforms list in `/settings`
- **WHEN** they click any desktop download link
- **THEN** the download starts and one anonymous download event with the platform, asset name and release tag is recorded
