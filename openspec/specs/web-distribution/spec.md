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
The web sidebar navigation SHALL mirror the categories, routes, badges, and controls defined in the desktop application, and SHALL also give direct access to History and My Profile in the Account section.

#### Scenario: Navigation categories match desktop taxonomy
- **GIVEN** an authenticated or guest user viewing the web sidebar
- **WHEN** the primary and secondary navigation sections are displayed
- **THEN** the Game section includes Home, Play (`/play`), Create Game (`/create`), Join Game (`/join`), and Current Lobby (`/lobby`), limited to the items valid for the current game state.
- **AND** the Account section includes My Profile (`/profile`), History (`/history`), Achievements (`/achievements`), Global Ranking (`/ranking`), Friends (`/friends`), and Saved Replays (`/replays`).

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

### Requirement: Guest Session Restoration
The web application SHALL recognize a restored anonymous session as a guest session. Guest status SHALL depend on the session itself, not on the user having pressed the guest button during the current page load.

#### Scenario: Guest reloads the page
- **GIVEN** a guest with an active anonymous session
- **WHEN** they reload any page
- **THEN** they are still shown as a guest, with the same guest username and the guest account settings

#### Scenario: Guest links an account
- **GIVEN** a guest whose session was restored after a reload
- **WHEN** they successfully link a Google or GitHub identity
- **THEN** they are no longer treated as a guest and their username is preserved

### Requirement: Non-Empty Player Name
The web application SHALL always use a non-empty player name when a match or room is created or joined. It SHALL use the profile username when available and otherwise a localized fallback name.

#### Scenario: Guest starts a game after reloading
- **GIVEN** a guest has reloaded `/create`
- **WHEN** they start a local game
- **THEN** the action is enabled and the match uses their guest username

#### Scenario: Profile is still loading
- **GIVEN** a signed-in user whose profile has not loaded
- **WHEN** they open `/create`
- **THEN** the start action is available and a non-empty fallback name is used

### Requirement: Expired Authentication Link Recovery
The password reset and email confirmation pages SHALL be reachable without a session. When the link is invalid or expired they SHALL say so and SHALL let the user request a new email from the same page, without revealing whether the address is registered.

#### Scenario: Expired reset link
- **GIVEN** a visitor without a session
- **WHEN** they open an expired password reset link
- **THEN** they see that the link expired and can request a new one by entering their email

#### Scenario: Expired confirmation link
- **GIVEN** a visitor without a session
- **WHEN** they open an expired confirmation link
- **THEN** they see that the link expired and can resend the confirmation email

#### Scenario: Unknown email
- **GIVEN** the expired-link page
- **WHEN** a new email is requested for an unregistered address
- **THEN** the same neutral confirmation is shown as for a registered address

### Requirement: Match Dialogs at Every Width
The result and resign dialogs on the web match screen SHALL be visible and usable at every supported window width, and opening one SHALL NOT move, resize or hide the board.

#### Scenario: Game ends in a narrow window
- **GIVEN** a local game in a window 768px wide
- **WHEN** the game ends
- **THEN** the result dialog is visible with its actions, and the board stays in place behind it

#### Scenario: Resigning in a narrow window
- **GIVEN** a game in progress in a window 1024px wide
- **WHEN** the player presses Resign
- **THEN** the confirmation dialog is visible

### Requirement: Local Match Restoration After Reload
The web application SHALL keep an unfinished local match in browser storage and SHALL restore its board, turn, move history and clocks after a reload. Time while the page is closed SHALL NOT be deducted. Invalid stored data SHALL be discarded.

#### Scenario: Reload in the middle of a game
- **GIVEN** a local match with several moves played
- **WHEN** the player reloads the page
- **THEN** the same match continues with the same turn, history and remaining time

#### Scenario: Invalid stored match
- **GIVEN** stored match data that cannot be validated
- **WHEN** the application loads
- **THEN** the data is discarded and the normal idle state is shown

### Requirement: Play Now Starts Play
The Play Now action on Home SHALL open the active match if there is one. Otherwise it SHALL start a local match with the last used local settings, or the default settings the first time.

#### Scenario: No active match
- **GIVEN** a player without an active match
- **WHEN** they select Play Now
- **THEN** a local match starts and the board is shown

#### Scenario: Active match
- **GIVEN** a player with an unfinished match
- **WHEN** they select Play Now
- **THEN** that match is shown and no new match is created

### Requirement: Resignation Confirmation Preference
The web application SHALL ask for confirmation before resigning only when the "Confirm resignation" setting is enabled.

#### Scenario: Confirmation disabled
- **GIVEN** the setting is disabled
- **WHEN** the player selects Resign
- **THEN** the match ends by resignation without a dialog

#### Scenario: Confirmation enabled
- **GIVEN** the setting is enabled
- **WHEN** the player selects Resign
- **THEN** a confirmation dialog is shown and the match continues unless they confirm

### Requirement: Accurate Local Match Duration
The web application SHALL record the time actually played in a saved local match, and SHALL show the same duration in the result modal.

#### Scenario: Saving a finished game
- **GIVEN** a local match that took 90 seconds to play
- **WHEN** the player saves it
- **THEN** the stored duration and the result modal both show 90 seconds

### Requirement: Local Rematch
After a local match ends, the result modal SHALL offer a rematch that starts a new match with the same players and time control, with sides swapped.

#### Scenario: Starting a rematch
- **GIVEN** a finished local match
- **WHEN** the player selects Rematch
- **THEN** an empty board opens with the sides swapped and full clocks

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

### Requirement: Collapsed Sidebar Actions
When the sidebar is collapsed, settings and sign-out SHALL remain available.

#### Scenario: Collapsed on a wide screen
- **GIVEN** a wide screen with the sidebar collapsed
- **WHEN** the user looks for settings or sign-out
- **THEN** both actions can be used without expanding the sidebar

### Requirement: No Sideways Scrolling
Every web page SHALL be usable without sideways page scrolling at viewport widths from 360px up.

#### Scenario: Narrow viewport
- **GIVEN** a viewport 360px wide
- **WHEN** the user opens any route
- **THEN** all content and actions can be reached by vertical scrolling

#### Scenario: Medium viewport
- **GIVEN** a viewport 768px wide
- **WHEN** the user opens Friends or Settings
- **THEN** no control or text covers another

### Requirement: Web Replay Loading States
The web replay page SHALL load the moves as soon as the match data is available, and SHALL never be blank: it SHALL show a loading, not found, no recorded moves or error state, each with a way to go back.

#### Scenario: Opening a saved match
- **GIVEN** a signed-in player with a stored match of 45 moves
- **WHEN** they open its replay from any page that links to it
- **THEN** the board and playback controls appear and all 45 moves can be stepped through

#### Scenario: Match without recorded moves
- **GIVEN** a stored match that has no moves
- **WHEN** its replay is opened
- **THEN** the page says that no moves were recorded and offers a way back

### Requirement: Web Audio Feedback
The web application SHALL play sounds for moves, sub-board captures, match results and match start, according to the volume and mute settings, and SHALL NOT play background music. Audio SHALL start only after a user interaction, and the game SHALL work normally when audio is unavailable.

#### Scenario: Move sound
- **GIVEN** audio is not muted and the user has interacted with the page
- **WHEN** a move is played
- **THEN** one move sound plays at the configured level

#### Scenario: Mute all
- **GIVEN** audio is not muted
- **WHEN** the user enables Mute all
- **THEN** all sound stops immediately and the saved levels are kept

#### Scenario: Restored match
- **GIVEN** an unfinished match is restored after a reload
- **WHEN** its earlier moves are loaded
- **THEN** no sounds play for those moves

#### Scenario: Audio unavailable
- **GIVEN** a browser that blocks or lacks audio support
- **WHEN** a match is played
- **THEN** the match works without errors

### Requirement: Page Titles
Each web route SHALL set a browser tab title that names the page in the selected language.

#### Scenario: Navigating between pages
- **GIVEN** the interface in Spanish
- **WHEN** the user opens Ranking and then Settings
- **THEN** the tab title changes to the Spanish name of each page

### Requirement: Not Found Page
An unknown web address SHALL show a page in the application's style with a link to Home, whether or not the visitor is signed in, and SHALL return a 404 status.

#### Scenario: Unknown address without a session
- **GIVEN** a visitor without a session
- **WHEN** they open an address that does not exist
- **THEN** they see the not-found page instead of the login form and the response status is 404

### Requirement: Self-Hosted Fonts
The web application SHALL serve its fonts from its own origin.

#### Scenario: Loading a page
- **GIVEN** a first-time visitor
- **WHEN** any page loads
- **THEN** no font or font stylesheet is requested from a third-party origin

### Requirement: Complete Interface Translation
With a supported language selected, all interface text in the web application SHALL appear in that language, including dialogs, tooltips, accessible names and error messages. Dates and numbers SHALL follow the same language.

#### Scenario: Playing in Spanish
- **GIVEN** Spanish is selected
- **WHEN** the user plays a match to the end
- **THEN** the turn text, tabs, buttons, dialogs and result appear in Spanish

#### Scenario: Service error
- **GIVEN** Spanish is selected
- **WHEN** signing in fails because of wrong credentials
- **THEN** the error is shown in Spanish

### Requirement: Initial Language Detection
On the first visit, the web application SHALL use the browser's preferred language when it is supported, and English otherwise. A language chosen by the user SHALL take priority on later visits.

#### Scenario: First visit from a Spanish browser
- **GIVEN** a visitor with no saved language and a browser set to Spanish
- **WHEN** they open the application
- **THEN** the interface appears in Spanish

#### Scenario: Saved choice
- **GIVEN** a user who chose English in a browser set to Spanish
- **WHEN** they return
- **THEN** the interface appears in English
