## MODIFIED Requirements

### Requirement: Desktop Installation Promotion and Feature Discovery Banner
On computers, the web application Home view SHALL display a prominent promotion card showcasing the desktop application and the features the web version lacks (Visual AI Builder, local Minimax/MCTS AI opponents, zero-latency offline play, and local tournaments). It SHALL NOT be offered on phones or tablets. The banner SHALL detect the visitor's operating system to offer a direct one-click download of the latest release artifact, prioritizing compressed packages over raw uncompressed executables, with a secondary option to view all platforms. Every desktop download link in the web application, in the banner and in the all-platforms list, SHALL record an anonymous download event when clicked, as defined by the `admin-console` capability, without delaying the download.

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

### Requirement: Phone Navigation
Below 768px the web application SHALL replace the sidebar with a tab bar at the bottom with three actions: Play, Ranking and More. More SHALL open a menu with every navigation item available on wide screens, plus settings and sign-out. Play SHALL lead to the match or room in progress when there is one.

#### Scenario: Opening the menu on a phone
- **GIVEN** a signed-in user at 390px wide
- **WHEN** they tap More
- **THEN** all navigation items, settings and sign-out are available

#### Scenario: Returning to a match
- **GIVEN** a match in progress and the Friends page open
- **WHEN** the user taps Play
- **THEN** the match is shown

#### Scenario: Content width on a phone
- **GIVEN** a viewport 390px wide
- **WHEN** any page is shown with the menu closed
- **THEN** the page content uses the full width

## ADDED Requirements

### Requirement: Mobile App Promotion
On Android, Home and Settings > Application SHALL offer the mobile app instead of the desktop app. While the app is not public on Google Play, the offer SHALL open a dialog that explains how to join the closed test and gives the address to write to. On iOS, including iPads that identify as a Mac, Home SHALL show no promotion and Settings > Application SHALL say that there is no app for the device.

#### Scenario: Android visitor
- **GIVEN** a visitor with an Android phone
- **WHEN** they open Home
- **THEN** a card invites them to the closed test and no desktop download is offered

#### Scenario: iOS visitor
- **GIVEN** a visitor with an iPhone or iPad
- **WHEN** they open Home
- **THEN** neither the desktop nor the mobile card is shown

### Requirement: Phone Layout
Below 768px every web page SHALL keep its main action reachable without searching for it, controls at least 44px high, text of at least 12px and text fields of at least 16px. Home SHALL fit in one screen from 360x584 of page area.

#### Scenario: Starting a game
- **GIVEN** a viewport 360px wide and 640px high
- **WHEN** the user opens Home or Create
- **THEN** the button that starts the game is visible without scrolling

#### Scenario: Typing on an iPhone
- **GIVEN** any text field
- **WHEN** it receives the focus
- **THEN** the browser does not zoom into the page
