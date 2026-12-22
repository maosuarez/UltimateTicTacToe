## REMOVED Requirements

### Requirement: No AI Opponent on Mobile
**Reason**: Mobile now offers the built-in bots, computed on the device.
**Migration**: See "Mobile AI Opponents".

## MODIFIED Requirements

### Requirement: Mobile Design Token and Action Parity
The mobile application SHALL strictly use the design system color tokens (`@ultimate-tricki/ui`) and provide action parity with web and desktop for supported mobile capabilities (Local PvP, games against the built-in bots, Online multiplayer, Account profile/history).

#### Scenario: Visual styling consistency
- **GIVEN** any screen rendered in `apps/mobile`
- **WHEN** theme colors, player X/O accents, background surfaces, and borders are rendered
- **THEN** they reference the unified color tokens from `@ultimate-tricki/ui` consistent with desktop and web.

### Requirement: Mobile Tab Navigation
The mobile app SHALL provide a persistent bottom tab bar with Play, Ranking, Friends, History and Profile destinations, and SHALL hide it while a local, AI or online match screen is active.

#### Scenario: Navigating between sections
- **WHEN** an authenticated or guest user taps a tab
- **THEN** the corresponding section is shown and the tab is highlighted as active.

#### Scenario: Playing a match
- **WHEN** a local, AI or online match screen is open
- **THEN** the tab bar is not rendered so the board uses the full height.

## ADDED Requirements

### Requirement: Mobile AI Opponents
The mobile app SHALL let any player, guests included, play against the built-in `easy`, `medium` and `hard` bots without a connection. The player SHALL be X and move first. The search SHALL give the thread back regularly so the interface keeps responding.

#### Scenario: Starting a game against a bot
- **GIVEN** the player opens "Play vs AI"
- **WHEN** they tap one of the three bots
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
The mobile home screen SHALL offer AI, online and local play, and SHALL show a decorative board that plays a legal game by itself. The board SHALL stay still when the system asks for reduced motion and SHALL be hidden from screen readers.

#### Scenario: Reduced motion
- **GIVEN** the system asks for reduced motion
- **WHEN** the home screen opens
- **THEN** the board shows the finished game without moving
