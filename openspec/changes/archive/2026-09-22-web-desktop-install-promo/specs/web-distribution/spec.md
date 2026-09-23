## ADDED Requirements

### Requirement: Desktop Installation Promotion and Feature Discovery Banner
The web application Home view SHALL display a prominent promotion card showcasing the desktop application and its exclusive features (Visual AI Builder, local Minimax/MCTS AI opponents, zero-latency offline play, and local tournaments). The banner SHALL detect the visitor's operating system to offer a direct one-click download of the latest release artifact, with a secondary option to view all platforms.

#### Scenario: Detected OS direct download on web home
- **GIVEN** a visitor on a supported operating system (Windows, macOS, Linux) visiting the web Home page
- **WHEN** the desktop promotion banner is displayed
- **THEN** it highlights the visitor's detected OS with a direct download button for the latest release, along with the version number.

#### Scenario: Desktop-exclusive feature discovery showcase
- **GIVEN** a web user viewing the desktop promotion card
- **WHEN** reviewing the banner
- **THEN** it displays feature pills highlighting desktop capabilities (Visual AI Builder, Local AI Opponents, Zero-latency Offline Play) and provides a link to browse all download targets in `/settings`.
