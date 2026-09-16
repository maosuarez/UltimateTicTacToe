## ADDED Requirements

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
