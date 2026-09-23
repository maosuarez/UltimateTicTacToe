# Web Distribution Specification

## Purpose

Defines how the application degrades gracefully to function without Tauri as a pure web distribution for broader accessibility.

## Requirements

### Requirement: Web Environment Detection and Degradation
The web target SHALL be a dedicated `apps/web` Next.js application, built and deployed independently of `apps/desktop` (Vercel), rather than a single Vite bundle that detects `window.__TAURI__` at runtime and degrades in place. `apps/web` SHALL use browser-native storage and Supabase for all persistence, and SHALL NOT reference Tauri APIs, Tauri plugins, or desktop-specific UI elements (e.g. native window controls) anywhere in its build.

#### Scenario: Running in standard web browser
- **GIVEN** a user opens `apps/web` in a browser
- **WHEN** the application initializes
- **THEN** it uses browser-native storage (e.g. LocalStorage/IndexedDB) and Supabase directly, with no runtime check for `window.__TAURI__` or environment-detection branch selecting a "Tauri path," and no desktop-specific UI element (e.g. native window controls) is rendered.

#### Scenario: Building the web app
- **GIVEN** `apps/web` is built for deployment
- **WHEN** the build output is inspected
- **THEN** it contains no reference to `@tauri-apps/*` or `window.__TAURI__`.

### Requirement: Cloud-first Web Fallback
When running in a pure web environment, the system SHALL prefer cloud synchronization (Supabase) over local persistence to ensure a consistent experience across browsers.

#### Scenario: Saving a local replay in web mode
- **GIVEN** the user saves a replay in web mode
- **WHEN** the save command is issued
- **THEN** the system bypasses the local SQLite abstraction and attempts to store the replay via the Supabase cloud backend or browser storage.

### Requirement: Dynamic Database Global Ranking and Conditional Stats
The web application SHALL fetch live ranking data directly from the Supabase database (`profiles` and `user_stats`) with dynamic rank assignment and calculated win-rate percentages. Personalized user statistics SHALL only be fetched when an active authenticated user session is present.

#### Scenario: Viewing global ranking with database entries
- **GIVEN** registered players exist in the database with recorded matches
- **WHEN** any user navigates to `/ranking` in `apps/web`
- **THEN** the top 3 players are displayed in gold/silver/bronze podium cards and remaining players in a scrollable ranked list populated dynamically from Supabase.

#### Scenario: Unauthenticated or guest user visits statistics view
- **GIVEN** a guest user or unauthenticated visitor
- **WHEN** user profile or match history statistics are rendered
- **THEN** the application suppresses authenticated API calls and renders guest/unranked fallback states without network errors.

### Requirement: Streamlined Web Sidebar Navigation
The web sidebar SHALL categorize primary navigation items cleanly without placing historical logs or profile links inside the active gameplay category.

#### Scenario: Inspecting web primary navigation
- **GIVEN** the expanded web sidebar
- **WHEN** viewing the Game section
- **THEN** the Game section displays only Home (`/`), Play (`/play`), Create Game (`/create`), Join Game (`/join`), and Current Lobby (`/lobby`), and excludes History and Profile.

### Requirement: Web Settings View Parity
The web application SHALL provide a full-featured `/settings` page mirroring desktop `ViewSettings`, and clicking the settings gear in the sidebar footer SHALL navigate to this page.

#### Scenario: Accessing settings from sidebar footer
- **GIVEN** an active web session
- **WHEN** the user clicks the settings gear icon in the sidebar footer
- **THEN** the web app routes to `/settings` displaying Appearance, Audio, Gameplay, Accessibility, Account, and Developer configuration tabs.

### Requirement: Web Play Screen Idle and Match View Parity
When no game is active, the `/play` route SHALL render the animated "No Active Game" empty state card with animated SVG grid and quick action buttons. When a game is in progress, `/play` SHALL render the complete 3-column game layout.

#### Scenario: Navigating to Play without an active match
- **GIVEN** no match is currently active in `gameStore`
- **WHEN** the user visits `/play`
- **THEN** an animated idle card is displayed with options to "Create Game" or "Join Game".

#### Scenario: Active match on Play route
- **GIVEN** a local or online match has commenced
- **WHEN** the user views `/play`
- **THEN** the full 3-column match layout (player cards, captures, move history, macroboard, and chat/actions) is rendered.

### Requirement: Web Create and Join Game View Parity
The web application SHALL provide wide, responsive `/create` and `/join` routes matching the desktop layout, including interactive private room code inputs, public room filters, and real-time multiplayer subscriptions.

#### Scenario: Browsing public rooms on Join page
- **GIVEN** open multiplayer rooms in Supabase
- **WHEN** the user visits `/join` in `apps/web`
- **THEN** the room list is populated and updates dynamically via real-time WebSocket/Supabase event subscriptions.

### Requirement: Mandatory Web Authentication and Guest Gate
The web application SHALL enforce an initial authentication gate before allowing access to any gameplay or account views. If the user does not possess an active authenticated session or has not explicitly chosen to enter as a guest, the web application SHALL display the authentication view exclusively.

#### Scenario: Unauthenticated initial visit
- **GIVEN** a user opens `apps/web` without an active Supabase session or guest token
- **WHEN** the application completes session verification
- **THEN** only the Login / Registration / Guest screen is rendered, blocking access to all game routes and navigation items.

#### Scenario: Persistent authenticated session
- **GIVEN** a registered user who previously signed in with "Remember me" enabled
- **WHEN** they reopen `apps/web`
- **THEN** the active Supabase session is automatically restored and the user enters directly into the Home view.

#### Scenario: Guest mode entry
- **GIVEN** an unauthenticated user on the login screen
- **WHEN** they submit the Guest form with a display name
- **THEN** a guest session is established and they are redirected to the Home dashboard with unranked permissions.

### Requirement: Web Sidebar Navigation and Action Parity with Desktop
The web sidebar navigation SHALL mirror the exact categories, routes, badges, and controls defined in the desktop application.

#### Scenario: Navigation categories match desktop taxonomy
- **GIVEN** an authenticated or guest user viewing the web sidebar
- **WHEN** the primary and secondary navigation sections are displayed
- **THEN** the Game section includes Home, Play (`/play`), Create Game (`/create`), Join Game (`/join`), Current Lobby (`/lobby`), History (`/history`), and My Profile (`/profile`).
- **AND** the Account section includes Achievements (`/achievements`), Global Ranking (`/ranking`), Friends (`/friends`), and Saved Replays (`/replays`).

#### Scenario: Web sidebar footer actions
- **GIVEN** an expanded web sidebar
- **WHEN** inspecting the sidebar footer
- **THEN** the footer displays the user avatar, display name, ELO or Guest status, a settings dialog button, and a sign-out button triggering a confirmation modal.

### Requirement: Web Login and Session Management Parity
The web application SHALL provide a tabbed authentication component matching desktop `ViewLogin` with Sign In, Create Account, and Guest tabs, real-time username availability check, password strength indicators, and sign-out confirmation dialogs.

#### Scenario: Live username availability feedback on web registration
- **GIVEN** a user on the Create Account tab in `apps/web`
- **WHEN** they type a username of 3 or more valid characters
- **THEN** a debounced check is sent to Supabase and visual availability feedback (available/taken) is displayed below the input.

### Requirement: Web Language Persistence
The web application SHALL persist the user's language preference using `localStorage` or another browser-native storage API.

#### Scenario: Saving language preference on web
- **GIVEN** the user selects a new language in the web app
- **WHEN** the preference is saved
- **THEN** it persists in the browser's storage, ensuring the selected language is restored when the user refreshes or reopens the web app.

### Requirement: Desktop Installation Promotion and Feature Discovery Banner
The web application Home view SHALL display a prominent promotion card showcasing the desktop application and its exclusive features (Visual AI Builder, local Minimax/MCTS AI opponents, zero-latency offline play, and local tournaments). The banner SHALL detect the visitor's operating system to offer a direct one-click download of the latest release artifact, prioritizing compressed packages over raw uncompressed executables, with a secondary option to view all platforms. Every desktop download link in the web application, in the banner and in the all-platforms list, SHALL record an anonymous download event when clicked, as defined by the `admin-console` capability, without delaying the download.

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

