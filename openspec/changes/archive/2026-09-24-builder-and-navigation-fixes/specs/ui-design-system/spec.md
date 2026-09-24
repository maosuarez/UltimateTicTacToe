## ADDED Requirements

### Requirement: Dynamic Game Navigation State Lifecycle
The primary sidebar navigation in desktop and web applications SHALL dynamically reflect the active game lifecycle context, displaying only the valid next actions to avoid clutter and inconsistent navigation state:
1. **Waiting in Lobby**: When a player is waiting in an online lobby before match start (`phase === 'lobby'`), the primary game navigation items SHALL show only `Home` and `Current Lobby`. Redundant entry points (`Create Game`, `Join Game`, and `Play`) SHALL be hidden.
2. **Active Game in Progress**: When a match is actively underway (`isActive === true` and winner not decided), the primary game navigation items SHALL show only `Home` and `Play`. Redundant entry points (`Create Game`, `Join Game`, and `Current Lobby`) SHALL be hidden.
3. **Match Concluded on Game Screen**: When a match concludes (`gameWinner !== null`) and the player remains on the game screen reviewing the final result, the `Play` item SHALL remain accessible to view the finished board and result modal.
4. **Navigating Away from Concluded Match**: When the match is concluded and the player navigates away from the game view (e.g., clicking `Home`, `Profile`, or the Home action on the result modal), the concluded match session SHALL be terminated and reset, cleanly restoring the sidebar navigation to the idle state showing `Create Game` and `Join Game`, while hiding `Play` and `Current Lobby`.

#### Scenario: Navigating to Home after Match Completion
- **GIVEN** a player has just finished an online, local, or AI match and sees the result banner / modal on the game screen
- **WHEN** the player clicks "Home" or navigates to another screen
- **THEN** the finished match session is cleaned up and reset, and the sidebar immediately updates to show only "Create Game" and "Join Game" (alongside "Home"), without lingering "Play" or "Current Lobby" options.

#### Scenario: Waiting for Opponent in Lobby
- **GIVEN** a player has created or joined a multiplayer room and is in the lobby phase
- **WHEN** inspecting the sidebar navigation
- **THEN** the navigation displays "Home" and "Current Lobby", while "Create Game", "Join Game", and "Play" are hidden.

#### Scenario: Active Match Play
- **GIVEN** a match begins with an opponent or AI
- **WHEN** inspecting the sidebar navigation during gameplay
- **THEN** the navigation displays "Home" and "Play", while "Create Game", "Join Game", and "Current Lobby" are hidden.
