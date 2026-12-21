# Spec Delta

## ADDED Requirements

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
