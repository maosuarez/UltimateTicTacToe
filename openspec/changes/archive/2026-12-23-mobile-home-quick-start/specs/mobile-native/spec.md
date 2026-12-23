## MODIFIED Requirements

### Requirement: Mobile Home Screen
The mobile home screen SHALL offer AI, online and local play in a selector with a single main button whose text says what it starts, and SHALL fit without scrolling at the default text size on phones of 360x640 dp or more. For AI play it SHALL offer the choice of rival; for online play, 5 minutes, 10 minutes or a custom match; for local play, the names of both players. It SHALL show a small decorative board that does not move and is hidden from screen readers. On tall screens the choices SHALL take the height the board leaves.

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
- **WHEN** the player chooses the custom match and taps the main button
- **THEN** the online menu opens, with rooms, codes and every setting

#### Scenario: Changing the way to play
- **GIVEN** the home screen
- **WHEN** the player chooses another way to play
- **THEN** its choices replace the previous ones and the main button stays in place

#### Scenario: Coming back
- **GIVEN** a player who chose a way to play and opened it
- **WHEN** they return to the home screen
- **THEN** it is still chosen, with its options

## ADDED Requirements

### Requirement: Mobile Quick Match
Choosing a time for online play on Home SHALL lead to a match without further questions: the app SHALL join a public room that waits with the same starting time and belongs to someone else, or open a public room with that time when there is none.

#### Scenario: A room is waiting
- **GIVEN** a public room that waits with 5 minutes per player
- **WHEN** another player starts a 5-minute match from Home
- **THEN** they join that room and the match starts

#### Scenario: No room is waiting
- **GIVEN** no public room with the chosen time
- **WHEN** the player starts the match
- **THEN** a public room with that time is opened and the player waits in it

#### Scenario: The host is gone
- **GIVEN** a listed room whose host does not answer
- **WHEN** the wait for the host ends
- **THEN** the app looks for another room, and after two such rooms opens its own

#### Scenario: Giving up
- **GIVEN** a search or a room opened by a quick match
- **WHEN** the player cancels, leaves or goes back
- **THEN** the home screen shows and no room is opened afterwards

### Requirement: Mobile Player Name
The mobile app SHALL play online matches with the account's username, or the guest's name, and SHALL NOT offer to change it on the way to a match. A signed-in account SHALL be able to change its username in Settings, with the same rules as web and desktop.

#### Scenario: Entering an online match
- **WHEN** a player creates, joins or looks for an online match
- **THEN** no name is asked and the account's username or the guest's name is used

#### Scenario: Changing the username
- **GIVEN** a signed-in account in Settings
- **WHEN** the player saves a valid, unused username
- **THEN** it is stored and shown

#### Scenario: A username that cannot be used
- **GIVEN** a signed-in account in Settings
- **WHEN** the player saves a username that is taken or not valid
- **THEN** the reason shows and the username stays as it was
