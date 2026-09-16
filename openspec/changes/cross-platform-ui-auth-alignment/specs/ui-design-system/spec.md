## ADDED Requirements

### Requirement: Cross-Platform MetaBoard and Mark Alignment
All mark components (`Mark`, `XMark`, `OMark`) and macroboard miniature previews (`MetaBoard`) SHALL maintain strict flexbox and SVG display alignment across all rendering targets, ensuring icons are vertically centered within cells without bottom clipping or squashing.

#### Scenario: Rendering sample MetaBoard in sidebar header
- **GIVEN** the sidebar header in `apps/web` or `apps/desktop`
- **WHEN** the 3x3 sample `MetaBoard` is rendered
- **THEN** every sub-board cell and SVG mark within it is centered, fills its allocated cell proportional to the specified size, and has zero baseline margin compression.

### Requirement: Cross-Platform Authentication UI Architecture
Authentication and session management UI components SHALL support a unified three-tab workflow (Sign In, Create Account, Guest Mode) across platforms with password strength meters, inline validation, and confirmation overlays for session termination.

#### Scenario: Sign-out confirmation dialog
- **GIVEN** a signed-in user clicking the sign-out button
- **WHEN** the sign-out action is triggered
- **THEN** a confirmation modal is shown with options to Cancel or confirm Sign Out, rather than immediately terminating the session without user confirmation.
