## ADDED Requirements

### Requirement: Standardized Game Result Modal Surface and Theming
The game result modal displayed upon match completion SHALL render with a solid, fully opaque card background utilizing design system tokens (`--surface` or `--card`) and an outcome-specific ambient radial glow (`--green` for victory, `--red` for defeat, `--text-3` for draw), ensuring high contrast, crisp typography, and zero unwanted background translucency across both dark and light themes.

#### Scenario: Rendering in Dark Theme
- **GIVEN** a completed match in dark theme mode
- **WHEN** the game result modal is displayed
- **THEN** the modal container renders an opaque surface using `--surface` or `--card` with `var(--border)` and `var(--shadow-lg)` elevation
- **AND** the underlying board contents do not bleed through the modal card body.

#### Scenario: Rendering in Light Theme
- **GIVEN** a completed match in light theme mode
- **WHEN** the game result modal is displayed
- **THEN** the modal container renders an opaque light surface (`#FFFFFF`) with dark readable text (`#09090B`)
- **AND** the backdrop overlay dims or blurs the background without degrading modal text contrast.

### Requirement: Cross-Mode Outcome Resolution and Presentation
The game result modal SHALL determine and render outcome indicators (title, icon, subtitle) accurately based on the match mode and the local viewer's perspective:
1. In `ai` (or `custom_agent`) mode: The modal SHALL display "Victory" (🏆) when the human player wins, "Defeat" (💀) when the AI bot wins, or "Draw" (🤝) on a tie.
2. In `online` mode: The modal SHALL display "Victory" or "Defeat" evaluated against the viewer's assigned side (`mySide`), along with the termination reason (Grid Victory, Resignation, Timeout, Disconnection).
3. In `local` mode: The modal SHALL present a neutral or champion-announcement header identifying the winning player ("Player X Won" / "Player O Won") or "Draw", highlighting the victorious side's avatar card.

#### Scenario: Human player defeated by AI bot
- **GIVEN** a match against the AI bot where the bot claims three macroboard sub-boards in a row
- **WHEN** the match concludes
- **THEN** the modal opens with the "Defeat" state (💀 icon, red accent glow)
- **AND** the AI player card is marked with the WINNER badge.

#### Scenario: Human player victorious against AI bot
- **GIVEN** a match against the AI bot where the human player wins the macroboard
- **WHEN** the match concludes
- **THEN** the modal opens with the "Victory" state (🏆 icon, green accent glow)
- **AND** the human player card is marked with the WINNER badge.

#### Scenario: Online match conclusion
- **GIVEN** an online ranked or casual match
- **WHEN** the game concludes by resignation, grid victory, or timeout
- **THEN** the viewer whose side won sees "Victory" while the losing viewer sees "Defeat"
- **AND** the termination reason is explicitly displayed in the subtitle.

#### Scenario: Local pass-and-play match conclusion
- **GIVEN** a local match played on a single shared screen
- **WHEN** one player wins the macroboard
- **THEN** the modal header indicates the winning player side without assuming single-viewer victory framing
- **AND** both players' board capture counts and match statistics are displayed.

#### Scenario: Match ends in a draw
- **GIVEN** an active match in any mode
- **WHEN** all sub-boards are resolved with no macroboard line or grid moves are exhausted
- **THEN** the modal displays "Draw" (🤝 icon, neutral accent glow) and shows capture counts for both players.

### Requirement: Cross-Platform Match End Parity
Both the desktop native application and the web application SHALL present the unified result modal upon game completion, displaying identical match metrics (total moves, boards captured by X, boards captured by O, and elapsed match duration) and context-aware action buttons (Rematch, View Replay, and Home).

#### Scenario: Web application match completion
- **GIVEN** a user playing on `apps/web`
- **WHEN** a match concludes in either local or online mode
- **THEN** the full result modal is rendered with player avatars, statistics grid, and rematch/home controls
- **AND** dismissing the modal or clicking outside closes it cleanly.

#### Scenario: Desktop application match completion
- **GIVEN** a user playing on `apps/desktop`
- **WHEN** a match concludes in local, AI, or online mode
- **THEN** the standalone modular `ResultModal` component is rendered with all match statistics and relevant action triggers.
