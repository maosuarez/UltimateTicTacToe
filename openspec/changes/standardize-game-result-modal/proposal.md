## Why

When finishing a match against the AI bot, the application presents an expressive end-game result modal with avatars, stats, and outcome banners. However, due to invalid and missing CSS token references (`var(--bg-2)`) and translucent backdrop overlays, the modal dialog is transparent/translucent and suffers from poor contrast and readability in both light and dark themes.

Furthermore, match conclusion presentation is currently inconsistent across modes and platforms:
- Online and AI modes in desktop inline a large result modal directly in `App.tsx` (violating line-length standards and modularity), while vs-AI games inappropriately default to "Victory" framing even when the bot defeats the player.
- The web application renders a basic, unstyled 320px inline banner card instead of the rich result modal.

Standardizing this modal across all game modes (AI, local, online) and platforms with an opaque, theme-consistent surface ensures a polished, legible, and unified game-over experience.

## What Changes

- **Opaque, High-Contrast Modal Styling**: Fix the modal card background by replacing the non-existent `--bg-2` token with valid layered tokens (`var(--surface)` or `var(--card)` paired with radial glow overlays), eliminating unwanted translucency and guaranteeing high contrast and readability across both dark and light modes.
- **Unified ResultModal Component**: Extract the end-game modal from `App.tsx` into a modular, reusable `ResultModal` component (under 150 lines) shared across match modes.
- **Accurate Outcome Determination**:
  - In vs-AI matches, correctly display "Defeat" (💀) when the bot wins and "Victory" (🏆) when the player wins.
  - In Online matches, determine "Victory" vs "Defeat" from the local player's perspective (`mySide`), displaying match termination reasons (Grid Victory, Resignation, Timeout, Disconnection) and appropriate online actions (Rematch, View Replay, Return to Lobby / Home).
  - In Local Pass-and-Play, present a clear champion announcement ("Player X Won" / "Player O Won") or "Draw" without misleading single-player victory framing.
- **Platform Parity (Web & Desktop)**: Standardize game end presentation so both desktop and web play views utilize the same rich, polished post-game summary modal.

## Capabilities

### New Capabilities
<!-- None -->

### Modified Capabilities
- `ui-design-system`: Introduce standardized requirements for match-conclusion result modals, including surface opacity, theme-aware contrast tokens in light and dark modes, and cross-mode outcome presentation (AI, online, and local).

## Impact

- **UI Components**:
  - `apps/desktop/src/components/game/ResultModal.tsx`: New extracted standalone modal component.
  - `apps/desktop/src/App.tsx`: Remove the ~160 lines of inlined modal code and import `ResultModal`.
  - `apps/desktop/src/pages/GamePage.tsx`: Correct modal outcome triggering logic so AI bot victories result in 'defeat' for the player.
  - `apps/desktop/src/components/ui/ActiveMatchBlockedModal/index.tsx`: Clean up the invalid `--bg-2` reference to use `var(--surface)`.
  - `apps/web/src/components/game/ResultModal.tsx` & `apps/web/src/app/play/page.tsx`: Standardize web game conclusion with the full result modal.
- **Tokens & CSS**:
  - `packages/ui/src/tokens.css` and `apps/desktop/src/styles/globals.css`: Ensure modal surfaces and overlay backdrops are well-defined for both dark and light themes.
- **No breaking changes** to game state machines, network transports, or database schemas.
