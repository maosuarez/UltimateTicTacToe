## MODIFIED Requirements
### Requirement: Cross-Platform Match End Parity
Both the desktop native application and the web application SHALL present the unified result modal upon game completion, displaying identical match metrics (total moves, boards captured by X, boards captured by O, and elapsed match duration) and context-aware action buttons (Rematch, View Replay, and Home). After an online match, Rematch SHALL ask the rival and the modal SHALL show the state of the request.

#### Scenario: Web application match completion
- **GIVEN** a user playing on `apps/web`
- **WHEN** a match concludes in either local or online mode
- **THEN** the full result modal is rendered with player avatars, statistics grid, and rematch/home controls
- **AND** dismissing the modal or clicking outside closes it cleanly.

#### Scenario: Rival asks after the modal was closed
- **GIVEN** a finished online match whose result modal was closed
- **WHEN** the rival asks for a rematch
- **THEN** the modal opens again with Accept rematch
