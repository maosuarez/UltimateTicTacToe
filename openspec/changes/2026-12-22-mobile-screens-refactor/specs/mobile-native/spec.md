## MODIFIED Requirements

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

## ADDED Requirements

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
