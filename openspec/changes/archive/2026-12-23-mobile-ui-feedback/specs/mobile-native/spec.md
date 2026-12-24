## ADDED Requirements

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

## MODIFIED Requirements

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
