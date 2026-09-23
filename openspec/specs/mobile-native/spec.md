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

### Requirement: No AI Opponent on Mobile
The mobile app SHALL NOT include AI opponent selection UI, AI move computation, or any dependency on the desktop AI engine.

#### Scenario: Starting a new local game on mobile
- **GIVEN** a user starts a new local game in the mobile app
- **WHEN** the game mode selection screen is shown
- **THEN** only local PvP (hot-seat) is offered; no "vs AI" or difficulty option is present.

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
The mobile application SHALL strictly use the design system color tokens (`@ultimate-tricki/ui`) and provide action parity with web and desktop for supported mobile capabilities (Local PvP, Online multiplayer, Account profile/history).

#### Scenario: Visual styling consistency
- **GIVEN** any screen rendered in `apps/mobile`
- **WHEN** theme colors, player X/O accents, background surfaces, and borders are rendered
- **THEN** they reference the unified color tokens from `@ultimate-tricki/ui` consistent with desktop and web.
