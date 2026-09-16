# Mobile Native Specification

## Purpose

Defines the platform boundaries, storage adapters, and service parity requirements for the React Native mobile target, mirroring the role `desktop-native` plays for Tauri.

## Requirements

### Requirement: Native Storage Adapter for Mobile
The mobile app SHALL persist local-only data (settings, match history) through a mobile-native storage adapter (e.g. AsyncStorage or an on-device SQLite binding) instead of Tauri IPC or browser storage APIs.

#### Scenario: Saving a theme preference on mobile
- **GIVEN** the user changes their theme preference in the mobile app
- **WHEN** the preference is saved
- **THEN** it persists via the mobile-native storage adapter without invoking Tauri IPC or any browser storage API.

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
