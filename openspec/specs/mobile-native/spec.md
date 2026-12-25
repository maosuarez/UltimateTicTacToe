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
The mobile app SHALL provide a persistent bottom tab bar with at most three actions: Play, Ranking and More. More SHALL open a menu above its button with Friends, History and Profile. The bar SHALL be hidden while a local, AI or online match screen is active. Only one action SHALL be lit at a time: More while its menu is open.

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
The mobile app SHALL provide views for the global ranking, match history, user profile and achievements, using the same data contracts as desktop and web.

#### Scenario: Viewing the ranking
- **WHEN** the cloud backend is configured and the user opens Ranking
- **THEN** the first three stand on a podium with avatar, name and rating, the rest are listed by rating with rank, name, games played and win rate, and the signed-in user's row is highlighted.

#### Scenario: Own place far down
- **GIVEN** a signed-in user whose row is not on screen
- **WHEN** they look at the ranking
- **THEN** their row stays fixed at the bottom with their real position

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

#### Scenario: Progress of an achievement
- **WHEN** a locked achievement can be counted
- **THEN** a bar shows how much is done

### Requirement: Mobile Friends View
The mobile app SHALL let a signed-in user view friends, add a friend by username, and accept, decline or remove friendships. Tapping a friend SHALL open a sheet with their avatar, status, rating, position in the ranking and the record of online matches between both, from which they can be challenged when online, or removed.

#### Scenario: Accepting a request
- **WHEN** a signed-in user accepts a pending request
- **THEN** the requester appears in the friends list.

#### Scenario: Guest access
- **WHEN** a guest opens Friends
- **THEN** a prompt to sign in is shown.

#### Scenario: Friend offline
- **WHEN** the user opens the sheet of a friend who is not online
- **THEN** it says so and offers no challenge

### Requirement: Mobile Settings View
The mobile app SHALL keep every setting in Profile, with no separate Settings screen: for the match, vibration on Android, confirming moves, asking before resigning, highlighting the last move and the colors of X and O; for the app, language, reduced motion and clearing local match history; for a signed-in account, linking Google and GitHub, changing the password, signing out and deleting the account. It SHALL show the app version. A choice that does not work yet SHALL NOT be offered.

#### Scenario: Clearing local history
- **WHEN** the user clears local match history
- **THEN** local matches no longer appear in History.

#### Scenario: Colors of the marks
- **WHEN** the player chooses another color for X or O
- **THEN** the marks, the target sub-board, the cards and the light of every match take it, and it stays after a restart

#### Scenario: Resigning without the question
- **GIVEN** "Ask before resigning" is off
- **WHEN** the player taps Resign in Options
- **THEN** the match ends at once

#### Scenario: Reduced motion in the app only
- **GIVEN** a phone without reduced motion
- **WHEN** the player turns on "Reduce animations"
- **THEN** the app moves as if the phone had asked for it

#### Scenario: Provider already linked
- **GIVEN** an account linked to Google
- **WHEN** the player opens Profile
- **THEN** Google shows as connected and cannot be tapped

### Requirement: Mobile Online Result Persistence
When an online match finishes on mobile, the app SHALL save it to local history and SHALL also save it to the cloud when the user is authenticated and the match was not recorded by the server.

#### Scenario: Server-authoritative match
- **WHEN** a match recorded by the server finishes
- **THEN** it is saved locally only, since the server already holds the cloud record.

#### Scenario: Rematch
- **WHEN** a rematch finishes
- **THEN** it is saved as a match of its own, with the side the player had in it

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
- **GIVEN** a player on the Achievements screen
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

#### Scenario: New game keeps the players
- **GIVEN** a game on this phone, between two players or against a bot
- **WHEN** the player starts a new game from it
- **THEN** the board is emptied and the same names or the same rival play again, with no setup screen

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

### Requirement: Mobile Match Result
When a match ends on mobile, in any mode, the app SHALL show the exact final board with its winning line, who won, the boards won by each player, how it ended and its duration when known. A draw SHALL NOT be described as a victory. The entrance SHALL be animated, with confetti only for a winner, and SHALL be skipped when the system reduces motion. The result SHALL offer Home and the final board at full size.

#### Scenario: Local game ends
- **GIVEN** a local game on mobile
- **WHEN** a player wins
- **THEN** the result names the winner, Rematch starts a new game with the same names and settings, and Other players goes back to the names

#### Scenario: Reduced motion
- **GIVEN** a phone with reduced motion
- **WHEN** a match ends
- **THEN** the whole result is there at once, without confetti

#### Scenario: Small phone
- **GIVEN** a 360 by 568 screen
- **WHEN** a rated match ends
- **THEN** the result and its actions fit without scrolling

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
- **WHEN** the player opens Profile
- **THEN** it shows 0.6.2

### Requirement: Working Mobile Language Choice
The language chosen in the mobile Profile SHALL apply at once to all visible text and SHALL remain after a restart. On first launch the app SHALL use the phone's language when it is English or Spanish, and English otherwise.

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
- **GIVEN** a game against a bot
- **WHEN** it finishes
- **THEN** it is stored with mode `ai` and the bot's canonical name, and History shows it as Victory, Defeat or Draw

#### Scenario: Beating a bot
- **GIVEN** a player who beats the `easy` or `medium` bot
- **WHEN** the result shows
- **THEN** the main action starts a game against the next harder bot, and Rematch is the second one

#### Scenario: Any other ending against a bot
- **GIVEN** a defeat, a draw, or a victory over the `hard` bot
- **WHEN** the result shows
- **THEN** the main action is Rematch and the second one goes to the choice of level

### Requirement: Mobile Home Screen
The mobile home screen SHALL offer AI, online and local play in a selector with a single main button whose text says what it starts, and SHALL fit without scrolling at the default text size on phones of 360x640 dp or more. For AI play it SHALL offer the choice of rival; for online play, 5+3 or 10+5, and a way to a custom match that opens in one tap; for local play, the names of both players. It SHALL show a small decorative board that does not move and is hidden from screen readers. On phones of 360x740 dp or more, system bars included, the choices SHALL be full-width rows and local play SHALL show who starts and that the phone is passed after each turn. The header SHALL show the avatar of a signed-in player.

#### Scenario: Reduced motion
- **GIVEN** any motion setting of the system
- **WHEN** the home screen opens
- **THEN** the board shows one position of a game without moving

#### Scenario: Playing against a bot from Home
- **GIVEN** AI play is chosen on the home screen
- **WHEN** the player chooses a rival and taps the main button, which names that rival
- **THEN** the game against it starts at once

#### Scenario: Playing on one phone from Home
- **GIVEN** local play is chosen on the home screen
- **WHEN** the player types the names, or leaves them empty, and taps the main button
- **THEN** the game starts at once with those names, or with the default ones

#### Scenario: Setting up an online match
- **GIVEN** online play is chosen on the home screen
- **WHEN** the player taps the custom match
- **THEN** the online menu opens, with rooms, codes and every setting

#### Scenario: Changing the way to play
- **GIVEN** the home screen
- **WHEN** the player chooses another way to play
- **THEN** its choices replace the previous ones and the main button stays in place

#### Scenario: Coming back
- **GIVEN** a player who chose a way to play and opened it
- **WHEN** they return to the home screen
- **THEN** it is still chosen, with its options

### Requirement: Mobile Screen Frame
Every mobile screen SHALL keep its header and its main action in place while the content between them scrolls, and SHALL fit without scrolling at the default text size on phones of 360x640 dp or more, except lists.

#### Scenario: Creating an online room on a small phone
- **GIVEN** a 360x640 dp phone at the default text size
- **WHEN** the player opens online play
- **THEN** the room settings and the Create room button are visible without scrolling, and joining with a code and the public rooms are one tap away; only the editor of a custom time may need scrolling

#### Scenario: Large system text
- **GIVEN** a system text size at which a screen does not fit
- **WHEN** the screen opens
- **THEN** its content scrolls and nothing is cut off

#### Scenario: Guest on a screen that needs an account
- **GIVEN** a guest
- **WHEN** they open Friends or Achievements
- **THEN** the screen says an account is needed and offers a button to sign in

#### Scenario: Panel with much content
- **GIVEN** a panel with more content than fits
- **WHEN** it comes up from the bottom of the screen
- **THEN** its title and close button stay below the status bar

### Requirement: Mobile Quick Match
Choosing a time for online play on Home SHALL lead to a match without further questions: the app SHALL join a public room that waits with the same starting time and belongs to someone else, or open a public room with that time when there is none. The times SHALL be 5+3 and 10+5; a waiting room with the same starting time and another increment SHALL also do.

#### Scenario: A room is waiting
- **GIVEN** a public room that waits with 5 minutes per player, whatever its increment
- **WHEN** another player starts a 5+3 match from Home
- **THEN** they join that room and the match starts

#### Scenario: No room is waiting
- **GIVEN** no public room with the chosen time
- **WHEN** the player starts the match
- **THEN** a public room with that time and its increment is opened and the player waits in it

#### Scenario: The host is gone
- **GIVEN** a listed room whose host does not answer
- **WHEN** the wait for the host ends
- **THEN** the app looks for another room, and after two such rooms opens its own

#### Scenario: Giving up
- **GIVEN** a search or a room opened by a quick match
- **WHEN** the player cancels, leaves or goes back
- **THEN** the home screen shows and no room is opened afterwards

### Requirement: Mobile Player Name
The mobile app SHALL play online matches with the account's username, or the guest's name, and SHALL NOT offer to change it on the way to a match. A signed-in account SHALL be able to change its username in Profile, with the same rules as web and desktop.

#### Scenario: Entering an online match
- **WHEN** a player creates, joins or looks for an online match
- **THEN** no name is asked and the account's username or the guest's name is used

#### Scenario: Changing the username
- **GIVEN** a signed-in account in Profile
- **WHEN** the player saves a valid, unused username
- **THEN** it is stored and shown

#### Scenario: A username that cannot be used
- **GIVEN** a signed-in account in Profile
- **WHEN** the player saves a username that is taken or not valid
- **THEN** the reason shows and the username stays as it was

### Requirement: Mobile Match View
Games against the AI, online and on one phone SHALL share one view: the rival's card above the board, the player's own card below it and one bottom bar with the actions. The card of who plays SHALL stand out in the color of their mark and say it is their turn, and a soft light in that color SHALL come from their side of the screen. Cards SHALL show the clock online and the sub-boards won otherwise. The view SHALL fit a 360x640 screen without scrolling.

#### Scenario: The rival's turn online
- **GIVEN** an online match
- **WHEN** it is the rival's turn
- **THEN** their card and the sub-board they must play in take the color of their mark, and the board accepts no moves

#### Scenario: Connection lost
- **GIVEN** an online match
- **WHEN** the connection drops
- **THEN** a notice over the board says so, the board accepts no moves, Chat is disabled and Options still opens

#### Scenario: Little time left
- **GIVEN** an online match with a clock
- **WHEN** a player has 30 seconds or less
- **THEN** their clock is marked in red

#### Scenario: Resigning
- **GIVEN** an online match
- **WHEN** the player opens Options and taps Resign
- **THEN** a confirmation is shown before the match ends

#### Scenario: Reduced motion
- **GIVEN** the system asks for reduced motion
- **WHEN** the turn changes or a message arrives
- **THEN** cards, light and message change without animation

### Requirement: Mobile Quick Match Settings
The match view SHALL offer settings that apply at once and are kept on the phone: vibrate on each move, on Android, and confirm each move.

#### Scenario: Confirming moves
- **GIVEN** "Confirm each move" is on
- **WHEN** the player taps a free cell
- **THEN** the cell is only marked, and a second tap on it plays the move

### Requirement: Mobile Match Chat
During an online match the Chat action SHALL open the shared list of phrases and stickers. Choosing one SHALL send it and close the list. Each message SHALL show for about 3 seconds beside its sender's card, or over it when there is no free height, with no history.

#### Scenario: Receiving a message
- **GIVEN** an online match
- **WHEN** the rival sends a sticker
- **THEN** it shows beside the rival's card and goes away by itself, without covering the board

### Requirement: Mobile Automatic Match Saving
The mobile app SHALL save every finished local game and every game against a bot by itself, once: to the account when signed in, otherwise on the phone. When saving fails it SHALL say so and offer to try again and, for an account, to keep the match on the phone.

#### Scenario: Cloud save fails
- **GIVEN** a signed-in player without a connection
- **WHEN** a local game ends
- **THEN** the result says the match was not saved, and a retry stores it once under the same id

### Requirement: Mobile New Opponent
The result of an online match on mobile SHALL offer a new opponent, which leaves the match and searches with the same time as a quick match does.

#### Scenario: Asking for somebody else
- **GIVEN** a finished online match of 5 minutes
- **WHEN** the player taps New opponent
- **THEN** the app leaves the room and looks for a public room of 5 minutes, or opens one

### Requirement: Mobile History by Day with Totals
Mobile history SHALL group matches under their day on the phone's calendar and SHALL show each as X against O, with the loser dimmed, the mode, the moves and the result. Tabs SHALL choose between all, online, AI and local matches. Above the list, the open tab SHALL show how many were played, won, drawn and lost, in that order, counting every match of the account and the ones only on the phone.

#### Scenario: Choosing a way to play
- **GIVEN** a player with online and AI matches
- **WHEN** they open the AI tab
- **THEN** only matches against the AI are listed, and the totals count only those

#### Scenario: Local matches among all
- **GIVEN** a player with 2 local matches among others
- **WHEN** they look at all matches
- **THEN** the local ones count as played but not as won, drawn or lost, and a note says so

#### Scenario: Local tab
- **WHEN** the player opens the Local tab
- **THEN** the totals are the matches won by X, the draws and the matches won by O

#### Scenario: Nothing in a tab
- **GIVEN** a player without online matches
- **WHEN** they open the Online tab
- **THEN** the app says so and offers to play that way

### Requirement: Mobile Single Profile
The mobile app SHALL gather in one Profile screen who the player is, their rating, their achievements and every setting, and SHALL NOT repeat there the matches or totals of History. One Edit button SHALL change the avatar and the username together, in a panel that shows the chosen avatar before saving.

#### Scenario: Own progress
- **GIVEN** a signed-in player with rated matches
- **WHEN** they open Profile
- **THEN** they see their rating, how much it changed over the last 10 rated matches, a line with its history, their position in the ranking and their best mark

#### Scenario: No rated matches yet
- **GIVEN** a signed-in player without rated matches
- **WHEN** they open Profile
- **THEN** the rating shows with an invitation to play in place of the line

#### Scenario: Achievements at a glance
- **WHEN** a signed-in player opens Profile
- **THEN** their achievements pass sideways as large cards with a drawn medal, starting at the last one earned, and a button opens all of them

#### Scenario: Guest
- **GIVEN** a guest
- **WHEN** they open Profile
- **THEN** they can sign in or create an account right there, and only the settings that apply to them are shown

### Requirement: Mobile Friend Presence
While a signed-in user has the mobile app open it SHALL share them as online with their accepted friends, and as away as soon as it goes to the background. Friends SHALL be listed as online or offline, and the list SHALL follow changes without a reload.

#### Scenario: App in the background
- **GIVEN** a user seen online by a friend
- **WHEN** they switch to another app
- **THEN** the friend no longer sees them online and cannot challenge them

#### Scenario: Friend comes online on the phone
- **GIVEN** the Friends screen open
- **WHEN** a friend opens any of the apps
- **THEN** they move to the online section with a Challenge button

### Requirement: Android Release Builds
The project SHALL build a signed Android App Bundle in CI for each version tag, with a version code higher than the previous production build. The build SHALL fail when the backend settings are missing from the app. A version tag, or a manual request, SHALL publish the bundle on Google Play to internal testing and then to the closed testing tracks in use, never to production. A failure in closed testing SHALL NOT undo internal testing.

#### Scenario: Version tag
- **GIVEN** a project with its signing key and backend settings
- **WHEN** a `vX.Y.Z` tag is pushed
- **THEN** CI produces a signed `.aab` as an artifact and publishes the same version code to internal and closed testing

#### Scenario: Google Play not configured
- **GIVEN** no Google service account key
- **WHEN** a tag is pushed
- **THEN** CI still produces the `.aab` and warns that it was not uploaded

#### Scenario: Missing backend settings
- **GIVEN** no Supabase or web app address
- **WHEN** the build runs
- **THEN** the build fails instead of producing an app without accounts or online play

### Requirement: Minimal Android Permissions
The Android app SHALL NOT request permission to draw over other apps or to read or write shared storage.

#### Scenario: Release manifest
- **GIVEN** the Android app
- **WHEN** a release build is made
- **THEN** its manifest contains none of those permissions

### Requirement: Mobile Online Room Setup
The online menu SHALL offer the times of web and desktop (5+3, 10+5 and no clock) and an editor for 1 to 60 minutes per player and 0 to 60 seconds per move. Joining SHALL show one box for each of the six characters of a code, over the list of public games.

#### Scenario: A time of its own
- **GIVEN** the custom time is chosen
- **WHEN** the player sets 8 minutes and 3 seconds and creates the room
- **THEN** the room is opened with 8+3

#### Scenario: Typing a code
- **GIVEN** the Join tab
- **WHEN** the player types or pastes the six characters, with or without the hyphen
- **THEN** each one fills its box, the hyphen is added by the app and Join is enabled

#### Scenario: Incomplete code
- **GIVEN** the Join tab
- **WHEN** fewer than six characters are typed
- **THEN** Join is disabled

#### Scenario: Public games
- **GIVEN** the online menu
- **WHEN** the player opens Join
- **THEN** the code takes about two fifths of the space and the public games the rest
