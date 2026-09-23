## Why

The match replay experience suffers from two notable shortcomings:
1. **Unappealing & Uninformative Replay Cards**: In the saved replays view (`ReplaysPage.tsx`), match cards display a placeholder 60×60 gradient square with the generic text "9×9". Users cannot see the final state or the flow of the game at a glance, making identifying past matches difficult.
2. **Move Jumping & State Discontinuity in Playback**: When replaying games in `ViewReplay`, the viewer frequently skips moves or jumps between discontinuous states. This occurs because `reconstructBoardState` strictly enforces turn alternation and active sub-board constraints that reject valid recorded moves when intermediate state conditions diverge (e.g. drawn sub-boards or free-choice moves), causing subsequent moves to be discarded and desynchronizing the board. Furthermore, on web, completed matches save header records without calling `saveMatchMoves`, resulting in empty replays.

Replacing the placeholder thumbnail with a dynamic macroboard preview (`MetaBoard`) and refining the reconstruction engine to ensure sequential move fidelity will allow players to easily recognize and study their games move by move.

## What Changes

- **Visual Match Thumbnail in Replay Cards**:
  - Update `ReplayCard` in `ReplaysPage.tsx` to render a miniature `MetaBoard` preview displaying the macroboard outcome (sub-boards won by X, O, or drawn) or an animated progression snapshot, replacing the static "9×9" placeholder.
- **Robust Move Continuity in Board Reconstruction**:
  - Refactor `reconstructBoardState` in `@ultimate-tricki/game-core` to apply all recorded moves using their authoritative `move.by` attribute.
  - Fix destination board state checks: if the destination sub-board is won or completely filled (`cells.every(Boolean)`), set `activeSb = null` (free choice) rather than enforcing an invalid sub-board.
  - Eliminate premature move skipping (`continue`), ensuring every recorded move in `MoveHistory` is applied sequentially without skipping or desynchronizing turns.
- **Cross-Platform Move Persistence**:
  - Update `apps/web/src/app/play/page.tsx` to persist `match_moves` alongside the match header via `saveMatchMoves` upon game completion, ensuring web replays have complete move logs.
- **Enhanced Replay Viewer Stepper**:
  - Improve the move step navigation in `ViewReplay` with clear move numbers, smooth board transitions, and accurate active sub-board indicators at each move index.

## Capabilities

### New Capabilities
<!-- None; refines game-engine and ui-design-system capabilities -->

### Modified Capabilities
- `game-engine`: Update `Deterministic Replay Reconstruction` requirement to guarantee unconditional move application and comprehensive destination board state resolution (treating full boards as free-choice).
- `ui-design-system`: Add requirements for macroboard visual previews in replay cards and smooth step-by-step game progression display in the replay viewer.
- `cloud-backend`: Ensure move telemetry persistence across both web and desktop match completion flows.

## Non-Goals
- Changing live game rules or in-match turn validation.
- Implementing video/GIF recording or canvas export of matches.
- Modifying local tournament replay buffers.

## Acceptance Criteria
- Replay cards in `Saved Replays` render a visual macroboard (`MetaBoard`) reflecting the final board state instead of a static "9×9" square.
- Stepping through a replay forward or backward advances exactly one move at a time, updating the board state with 100% continuity without skipped moves or broken board states.
- Games completed in the web client persist all moves to `match_moves`, enabling full replay review identical to desktop.
- Navigating to the end of any replay renders the exact final state with correct winning lines and sub-board outcomes.

## Impact
- Core Engine: `packages/game-core/src/boardUtils.ts`.
- Desktop App: `apps/desktop/src/pages/ReplaysPage.tsx`, `apps/desktop/src/pages/ReplayPage.tsx`, `apps/desktop/src/hooks/useReplay.ts`.
- Web App: `apps/web/src/app/play/page.tsx`, `apps/web/src/app/replays/`.
