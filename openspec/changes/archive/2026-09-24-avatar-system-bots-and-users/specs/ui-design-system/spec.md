## ADDED Requirements

### Requirement: Player and Bot Avatar System
The application SHALL provide a unified avatar system across all views (game player cards, match result summaries, leaderboards, lobby screens, and navigation bars). The avatar system SHALL support curated built-in SVG presets, distinctive bot avatars for AI opponents, sanitized initials fallback, and custom avatar image URLs.

#### Scenario: Displaying bot avatar for Strategist
- **GIVEN** an active match against AI bot `Strategist (Hard)`
- **WHEN** the player card or match avatar renders
- **THEN** the avatar displays a dedicated robot/AI illustration instead of raw text initials `"S("`.

#### Scenario: Displaying bot avatars across difficulty tiers
- **GIVEN** an AI game with any difficulty tier (`easy`, `med`, `hard`, or custom agent)
- **WHEN** the opponent avatar renders in game, lobby, or result modal
- **THEN** the avatar displays the corresponding thematic bot illustration with the opponent's side accent gradient.

#### Scenario: Sanitized initials fallback for names with punctuation
- **GIVEN** a participant display for a name containing punctuation, brackets, or parentheses (e.g. `Strategist (Hard)` or `Alex [PRO]`)
- **WHEN** rendering text initials fallback
- **THEN** the initials extraction strips non-alphanumeric characters, producing clean letters (e.g. `SH` or `AP`) and never punctuation characters like `(` or `[`.

#### Scenario: Selecting an avatar preset in Profile
- **GIVEN** an authenticated user on the Profile or Settings page
- **WHEN** the user selects an avatar from the curated preset catalog
- **THEN** the user profile `avatarUrl` is updated and persisted
- **AND** all views throughout the application immediately render the selected avatar.

#### Scenario: Graceful fallback on broken avatar image
- **GIVEN** a user avatar with an unreachable or broken image URL
- **WHEN** image loading triggers an error
- **THEN** the avatar component seamlessly falls back to sanitized initials on an accent gradient without displaying broken image icons.
