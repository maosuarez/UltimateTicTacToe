## ADDED Requirements

### Requirement: Responsive Viewport Utilization and Central Alignment
The web application container layout SHALL utilize the full horizontal viewport budget (up to 1080px for wide forms and full width for 3-column match boards) without artificial column clamping, and standalone screens such as the authentication view SHALL be centered both horizontally and vertically.

#### Scenario: Centering authentication view
- **GIVEN** an unauthenticated web session
- **WHEN** the login and registration screen is rendered
- **THEN** the auth card is centered horizontally and vertically across the entire viewport without being constrained into an off-center or left-aligned column.

#### Scenario: Wide content view rendering
- **GIVEN** desktop and large tablet browser viewports
- **WHEN** viewing `/create`, `/join`, or `/settings`
- **THEN** the content occupies the full available width within a 1080px container constraint with multi-column grids.

### Requirement: Interactive Lobby Ping-Pong Idle Animation
The lobby idle state SHALL feature the signature CSS keyframe animation depicting animated X and O tokens passing a bouncing ping-pong ball back and forth.

#### Scenario: Waiting in an idle lobby
- **GIVEN** a user waiting on `/lobby` before a match begins
- **WHEN** the idle waiting card is displayed
- **THEN** the ping-pong ball bounce animation plays continuously between the blue X and red O avatars, respecting `prefers-reduced-motion` settings.
