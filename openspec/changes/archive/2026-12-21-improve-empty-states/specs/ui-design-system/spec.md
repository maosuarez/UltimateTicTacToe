# Spec Delta

## ADDED Requirements

### Requirement: Engaging Empty States
When a screen has no data yet, web, desktop and mobile SHALL show an illustration based on the game board and marks, a title, a sentence that explains what will appear there, and at least one working action that leads to it. Screens without the space SHALL use a compact form.

#### Scenario: No saved replays
- **GIVEN** a signed-in player without saved replays on web or desktop
- **WHEN** they open Saved Replays
- **THEN** an animated mini board, a short explanation and a Play a game action are shown

#### Scenario: No friends
- **GIVEN** a signed-in player without friends
- **WHEN** they open Friends
- **THEN** the illustration is shown with an Add friend action, and suggested players are shown when there are any

#### Scenario: No public games
- **GIVEN** no public room is open
- **WHEN** a player opens the public games list
- **THEN** the illustration is shown with a Create a public game action, without empty table headers

#### Scenario: A room appears
- **GIVEN** the public games empty state is shown
- **WHEN** another player opens a public room
- **THEN** the room replaces the empty state without a reload

### Requirement: Distinct Empty, Filtered and Failed States
Screens with lists SHALL distinguish between no data yet, no results for the current search or filter, and a failed request. Filtered lists SHALL offer to clear the filter, and failed requests SHALL offer a retry.

#### Scenario: Filter without results
- **GIVEN** open public rooms, none of which is Blitz
- **WHEN** the player selects the Blitz filter
- **THEN** the list says that no room matches and offers to clear the filter

#### Scenario: Request fails
- **GIVEN** the list of public rooms cannot be loaded
- **WHEN** the player opens the public games list
- **THEN** an error with Retry is shown instead of the empty state

### Requirement: Calm Empty State Motion
Empty state illustrations SHALL stay still when reduced motion is active, SHALL use the theme and player colors, and SHALL be ignored by screen readers.

#### Scenario: Reduced motion
- **GIVEN** a user with reduced motion turned on
- **WHEN** any empty state is shown
- **THEN** its illustration is a still image and all texts and actions are available
