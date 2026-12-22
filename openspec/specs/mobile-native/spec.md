# Mobile Native Specification

## Purpose

Defines the platform boundaries, storage adapters, and service parity requirements for the React Native mobile target, mirroring the role `desktop-native` plays for Tauri.

## Requirements

### Requirement: Native Storage Adapter for Mobile
The mobile app SHALL persist local-only data (settings, language preferences, match history) through a mobile-native storage adapter (e.g. AsyncStorage or an on-device SQLite binding) instead of Tauri IPC or browser storage APIs.

#### Scenario: Saving a theme preference on mobile
- **GIVEN** the user changes their theme preference in the mobile app
- **WHEN** the preference is saved
- **THEN** it persists via the mobile-native storage adapter without invoking Tauri IPC or any browser storage API.

#### Scenario: Saving a language preference on mobile
- **GIVEN** the user changes their language preference in the mobile app
- **WHEN** the preference is saved
- **THEN** it persists via the mobile-native storage adapter without invoking Tauri IPC or any browser storage API, ensuring the language is retained across app restarts.

### Requirement: Shared Game Logic Consumption
The mobile app SHALL consume game rules and shared types exclusively from `packages/game-core` and `packages/types`, and SHALL NOT reimplement or fork board/turn/victory logic locally.

#### Scenario: Validating a move on mobile
- **GIVEN** a player attempts a move in the mobile app
- **WHEN** the move is validated
- **THEN** the validation logic invoked is the same `packages/game-core` function used by desktop and web, producing identical results for identical inputs.

### Requirement: Multiplayer and Cloud Sync Parity
The mobile app SHALL connect to the same Supabase and WebSocket multiplayer contracts used by desktop and web, without protocol-level differences.

#### Scenario: Joining an online match from mobile
- **GIVEN** a match created from the web or desktop app
- **WHEN** a mobile user joins using the match code
- **THEN** the mobile app synchronizes game state through the same WebSocket transport contract, with no mobile-specific message format.

### Requirement: Mobile Full-Bleed Touch-Optimized Board Layout
The mobile game board SHALL scale responsively to fill the available screen width and height budget, eliminating unnecessary nested margins and maximizing cell touch targets for mobile usability.

#### Scenario: Board rendering on varying mobile viewports
- **GIVEN** a player in a local or online match on a mobile device
- **WHEN** the macroboard and sub-boards are rendered
- **THEN** the outer container takes 100% of the available width with minimal padding (<=8px), and sub-board cells expand to provide large, easily tappable touch targets without artificial outer gutters.

### Requirement: Mandatory Mobile Authentication Gate
The mobile application SHALL require an active authenticated session or an explicit guest mode selection before permitting access to gameplay or account screens.

#### Scenario: Launching mobile application while unauthenticated
- **GIVEN** a mobile user opening `apps/mobile` without an active session
- **WHEN** the initial session check completes
- **THEN** the mobile app presents the Login / Register / Guest screen, blocking access to game mode selection until authenticated or guest mode is confirmed.

### Requirement: Mobile Design Token and Action Parity
The mobile application SHALL strictly use the design system color tokens (`@ultimate-tricki/ui`) and provide action parity with web and desktop for supported mobile capabilities (Local PvP, games against the built-in bots, Online multiplayer, Account profile/history).

#### Scenario: Visual styling consistency
- **GIVEN** any screen rendered in `apps/mobile`
- **WHEN** theme colors, player X/O accents, background surfaces, and borders are rendered
- **THEN** they reference the unified color tokens from `@ultimate-tricki/ui` consistent with desktop and web.

### Requirement: Mobile Tab Navigation
The mobile app SHALL provide a persistent bottom tab bar with at most three actions: Play, Ranking and More. More SHALL open a menu above its button with Friends, History, Profile and Settings. The bar SHALL be hidden while a local, AI or online match screen is active.

#### Scenario: Navigating between sections
- **WHEN** an authenticated or guest user taps Play or Ranking
- **THEN** the corresponding section is shown and the tab is highlighted as active.

#### Scenario: Opening a section from More
- **WHEN** the user taps More and then a section
- **THEN** the menu closes, the section is shown, and More is highlighted as active.

#### Scenario: Closing the menu
- **GIVEN** the More menu is open
- **WHEN** the user taps outside it or uses Android Back
- **THEN** it closes and the screen underneath does not change.

#### Scenario: Playing a match
- **WHEN** a local, AI or online match screen is open
- **THEN** the tab bar is not rendered so the board uses the full height.

### Requirement: Mobile Ranking, History, Profile and Achievements Views
The mobile app SHALL provide views for the global ranking, match history, user profile with statistics, and achievements, using the same data contracts as desktop and web.

#### Scenario: Viewing the ranking
- **WHEN** the cloud backend is configured and the user opens Ranking
- **THEN** players are listed by rating with rank, name, games played and win rate, and the signed-in user's row is highlighted.

#### Scenario: Viewing history as a signed-in user
- **WHEN** a signed-in user opens History
- **THEN** cloud and local matches are listed together, newest first, with players, mode, moves and result.

#### Scenario: Viewing history as a guest
- **WHEN** a guest opens History
- **THEN** only local matches are listed.

#### Scenario: Achievements as a guest
- **WHEN** a guest opens Achievements
- **THEN** a prompt to sign in is shown instead of the achievement list.

#### Scenario: Hidden achievements
- **WHEN** a hidden achievement is still locked
- **THEN** its name and description are concealed.

### Requirement: Mobile Friends View
The mobile app SHALL let a signed-in user view friends, add a friend by username, and accept, decline or remove friendships.

#### Scenario: Accepting a request
- **WHEN** a signed-in user accepts a pending request
- **THEN** the requester appears in the friends list.

#### Scenario: Guest access
- **WHEN** a guest opens Friends
- **THEN** a prompt to sign in is shown.

### Requirement: Mobile Settings View
The mobile app SHALL provide a Settings view to choose the language preference, clear local match history, sign out and see the app version.

#### Scenario: Clearing local history
- **WHEN** the user clears local match history
- **THEN** local matches no longer appear in History.

### Requirement: Mobile Online Result Persistence
When an online match finishes on mobile, the app SHALL save it to local history and SHALL also save it to the cloud when the user is authenticated and the match was not recorded by the server.

#### Scenario: Server-authoritative match
- **WHEN** a match recorded by the server finishes
- **THEN** it is saved locally only, since the server already holds the cloud record.

### Requirement: Android Back Navigation
On Android, Back SHALL close an open dialog, or return to the previous screen, or go from a tab to Play. It SHALL close the app only from Play. During a game in progress it SHALL ask for confirmation before leaving.

#### Scenario: Back from a secondary screen
- **GIVEN** a player who opened Settings from Profile
- **WHEN** they press Back
- **THEN** Profile is shown and the app stays open

#### Scenario: Back during an online match
- **GIVEN** an online match in progress
- **WHEN** the player presses Back and chooses to stay
- **THEN** the match continues and the connection is not interrupted

### Requirement: System Bars and Keyboard
Mobile content and controls SHALL stay clear of the status bar, notch and gesture bar on Android and iOS. While the keyboard is open, the focused field and the action that submits the form SHALL be reachable.

#### Scenario: Phone with gesture navigation
- **GIVEN** an Android phone with a gesture bar
- **WHEN** any screen with the tab bar is shown
- **THEN** the title is below the status bar and the tabs are above the gesture bar

#### Scenario: Typing on a small phone
- **GIVEN** the sign-up form on a 360x640 screen
- **WHEN** the player focuses the last field
- **THEN** the field is visible and the submit button can be reached by scrolling

### Requirement: Mobile Touch Area Size
Every mobile control except board cells SHALL have a touch area of at least 44x44 points. Board cells SHALL be at least 36 points wide on a screen 390 points wide and at least 33 on one 360 wide.

#### Scenario: Board on a 390-point phone
- **GIVEN** a game on a screen 390 points wide
- **WHEN** the board is shown
- **THEN** each cell is at least 36 points wide and the board does not scroll sideways

#### Scenario: Declining a friend request
- **GIVEN** a pending friend request
- **WHEN** the player taps near the edge of the decline button
- **THEN** the tap is registered within a 44x44 area

### Requirement: Mobile Back Buttons
Every mobile screen that is not a tab SHALL show a control to go back.

#### Scenario: Leaving Settings
- **GIVEN** a player on the Settings screen
- **WHEN** they tap the back control
- **THEN** the previous screen is shown

### Requirement: Confirmation of Destructive Actions
The mobile app SHALL ask for confirmation before it erases a game in progress, clears local history, removes a friend or signs out, and SHALL change nothing when the user cancels.

#### Scenario: New game during a game
- **GIVEN** a local game with at least one move
- **WHEN** the player taps New game and cancels
- **THEN** the game continues unchanged

#### Scenario: New game after the end
- **GIVEN** a local game that has ended
- **WHEN** the player taps New game
- **THEN** a new game starts without a confirmation

### Requirement: Mobile Load Failures
When data cannot be loaded, the mobile app SHALL show a readable error with a retry action, and SHALL NOT present the failure as empty data or show a signed-in player as a guest.

#### Scenario: Friends fail to load
- **GIVEN** a signed-in player with friends while the server is unreachable
- **WHEN** they open Friends
- **THEN** an error with Retry is shown instead of "No friends yet"

#### Scenario: Cloud history fails
- **GIVEN** a player with local matches while the server is unreachable
- **WHEN** they open History
- **THEN** the local matches are listed with a notice that cloud matches could not be loaded

### Requirement: Mobile Room Connection Failures
The mobile lobby SHALL offer a retry when the connection fails, and SHALL tell the player when a room does not exist or does not answer.

#### Scenario: Unknown room code
- **GIVEN** a code that no host is using
- **WHEN** the player joins with it
- **THEN** the lobby reports that the room was not found and offers a way back

### Requirement: Mobile Local Match Summary
When a local game ends on mobile, the app SHALL show the winner, boards won, moves and duration, with Rematch, Save and Home actions.

#### Scenario: Local game ends
- **GIVEN** a local game on mobile
- **WHEN** a player wins
- **THEN** the summary appears, and Rematch starts a new game with the same names and settings

### Requirement: Single Entry per Match in Mobile History
Mobile history SHALL list each match once, even when it is stored both on the phone and in the cloud, and SHALL describe matches between accounts as Victory, Defeat or Draw from the player's side.

#### Scenario: Match stored in both places
- **GIVEN** an online match stored by the server and on the phone
- **WHEN** the player opens History
- **THEN** it appears once, as Victory if the player won

### Requirement: Mobile Sign-In Parity
The mobile app SHALL accept a username or an email at sign-in and SHALL offer a password reset request, as web and desktop do.

#### Scenario: Signing in with a username
- **GIVEN** a registered player
- **WHEN** they enter their username and the correct password
- **THEN** they are signed in

### Requirement: Accurate Mobile App Information
The mobile app SHALL show the real released version, and SHALL NOT ask a signed-in player to sign in.

#### Scenario: Version in Settings
- **GIVEN** an app built from version 0.6.2
- **WHEN** the player opens Settings
- **THEN** it shows 0.6.2

### Requirement: Working Mobile Language Choice
The language chosen in mobile Settings SHALL apply at once to all visible text and SHALL remain after a restart. On first launch the app SHALL use the phone's language when it is English or Spanish, and English otherwise.

#### Scenario: Choosing Spanish
- **GIVEN** the app in English
- **WHEN** the player chooses Español
- **THEN** every visible text changes to Spanish without a restart

#### Scenario: Restart
- **GIVEN** a player who chose Español
- **WHEN** they close and reopen the app
- **THEN** the interface is in Spanish

### Requirement: Mobile AI Opponents
The mobile app SHALL let any player, guests included, play against the built-in `easy`, `medium` and `hard` bots without a connection. The player SHALL be X and move first. The search SHALL give the thread back regularly so the interface keeps responding.

#### Scenario: Starting a game against a bot
- **GIVEN** AI play is chosen on the home screen
- **WHEN** the player chooses one of the three bots and taps Play
- **THEN** a game against it starts, with no connection needed

#### Scenario: The bot is thinking
- **GIVEN** a game against a bot
- **WHEN** it is the bot's turn
- **THEN** the screen says it is thinking, the board accepts no moves and every other control keeps responding

#### Scenario: Leaving while the bot thinks
- **GIVEN** a bot is choosing its move
- **WHEN** the player leaves or starts another game
- **THEN** the search stops and its move is never played

#### Scenario: Saving a game against a bot
- **GIVEN** a finished game against a bot
- **WHEN** the player saves it
- **THEN** it is stored with mode `ai` and the bot's canonical name, and History shows it as Victory, Defeat or Draw

### Requirement: Mobile Home Screen
The mobile home screen SHALL offer AI, online and local play in a selector with a single Play button, and SHALL fit without scrolling at the default text size on phones of 360x640 dp or more. For AI play it SHALL also offer the choice of rival. It SHALL show a decorative board that plays a legal game by itself. The board SHALL stay still when the system asks for reduced motion and SHALL be hidden from screen readers.

#### Scenario: Reduced motion
- **GIVEN** the system asks for reduced motion
- **WHEN** the home screen opens
- **THEN** the board shows the finished game without moving

#### Scenario: Playing against a bot from Home
- **GIVEN** AI play is chosen on the home screen
- **WHEN** the player chooses a rival and taps Play
- **THEN** the game against it starts at once

#### Scenario: Changing the way to play
- **GIVEN** the home screen
- **WHEN** the player chooses online or local play
- **THEN** the rivals give way to a description, the Play button stays in place, and Play opens that way to play

#### Scenario: Coming back
- **GIVEN** a player who chose a way to play and opened it
- **WHEN** they return to the home screen
- **THEN** it is still chosen

### Requirement: Mobile Screen Frame
Every mobile screen SHALL keep its header and its main action in place while the content between them scrolls, and SHALL fit without scrolling at the default text size on phones of 360x640 dp or more, except lists.

#### Scenario: Creating an online room on a small phone
- **GIVEN** a 360x640 dp phone at the default text size
- **WHEN** the player opens online play
- **THEN** the room settings and the Create room button are visible without scrolling, and joining with a code and the public rooms are one tap away

#### Scenario: Large system text
- **GIVEN** a system text size at which a screen does not fit
- **WHEN** the screen opens
- **THEN** its content scrolls and nothing is cut off

#### Scenario: Guest on a screen that needs an account
- **GIVEN** a guest
- **WHEN** they open Friends or Achievements
- **THEN** the screen says an account is needed and offers a button to sign in
