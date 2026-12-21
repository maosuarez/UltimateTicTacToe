# Spec Delta

## ADDED Requirements

### Requirement: Mobile Tab Navigation
The mobile app SHALL provide a persistent bottom tab bar with Play, Ranking, Friends, History and Profile destinations, and SHALL hide it while a local or online match screen is active.

#### Scenario: Navigating between sections
- **WHEN** an authenticated or guest user taps a tab
- **THEN** the corresponding section is shown and the tab is highlighted as active.

#### Scenario: Playing a match
- **WHEN** a local or online match screen is open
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
