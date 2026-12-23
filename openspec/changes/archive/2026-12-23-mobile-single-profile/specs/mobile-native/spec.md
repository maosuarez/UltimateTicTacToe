## ADDED Requirements

### Requirement: Mobile Single Profile
The mobile app SHALL gather in one Profile screen who the player is, their rating, their achievements and every setting, and SHALL NOT repeat there the matches or totals of History. One Edit button SHALL change the avatar and the username together.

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

## MODIFIED Requirements

### Requirement: Mobile Tab Navigation
The mobile app SHALL provide a persistent bottom tab bar with at most three actions: Play, Ranking and More. More SHALL open a menu above its button with Friends, History and Profile. The bar SHALL be hidden while a local, AI or online match screen is active.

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

### Requirement: Mobile Back Buttons
Every mobile screen that is not a tab SHALL show a control to go back.

#### Scenario: Leaving Settings
- **GIVEN** a player on the Achievements screen
- **WHEN** they tap the back control
- **THEN** the previous screen is shown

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
