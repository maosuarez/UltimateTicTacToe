## Context

Match replays in Ultimate Tic Tac Toe allow players to review games move-by-move. Currently:
- In `ReplaysPage.tsx`, match cards render a generic gradient box with "9×9" text. There is no visual indication of how the match concluded or which sub-boards each player won.
- In `reconstructBoardState` (`packages/game-core/src/boardUtils.ts`), strict live-game validation checks (`if (state.activeSb !== null && state.activeSb !== sbIdx) continue;`) drop valid historical moves whenever free-choice redirection, tied sub-boards, or sequence inference diverges. Dropping a single move reverses turn alternation and causes subsequent moves to fail, creating jarring state jumps and incomplete replays.
- In `apps/web/src/app/play/page.tsx`, completed matches save only the match header into `public.matches` without persisting the move sequence to `public.match_moves`.

## Goals / Non-Goals

**Goals:**
- Upgrade `reconstructBoardState` into a deterministic, unconditional replayer that attributes moves to `move.by`, accurately checks `isTargetWon` and `isTargetFull` to determine `activeSb`, and eliminates move skipping.
- Create a visual `ReplayThumbnail` component using `MetaBoard` to display the actual final macroboard state (sub-boards won by X, O, or draw) on each replay card.
- Persist moves (`saveMatchMoves`) upon match completion in the web app, establishing full parity with desktop.
- Guarantee that stepping forward or backward in `ViewReplay` displays exact incremental single-move transitions.

**Non-Goals:**
- Creating video rendering or animated canvas export engines.
- Modifying in-game live turn validators.

## Decisions

### 1. Robust Sequential Reconstruction Engine
- **Choice**: Refactor `reconstructBoardState` in `@ultimate-tricki/game-core`:
  ```ts
  export function reconstructBoardState(moves: MoveHistory[], upToIndex: number): GameState {
    let state = initGame();
    const limit = Math.min(upToIndex, moves.length - 1);
    for (let i = 0; i <= limit; i++) {
      const move = moves[i];
      const { sb: sbIdx, cell, by } = move;
      if (sbIdx < 0 || sbIdx > 8 || cell < 0 || cell > 8) continue;

      const next: GameState = JSON.parse(JSON.stringify(state)) as GameState;
      next.sb[sbIdx].cells[cell] = by;

      const subResult = checkWin(next.sb[sbIdx].cells);
      if (subResult.winner) {
        next.sb[sbIdx].winner = subResult.winner;
        next.sb[sbIdx].winLine = subResult.line;
      }

      const targetSb = next.sb[cell];
      const isTargetDecided = targetSb.winner !== null || targetSb.cells.every((c) => c !== null);
      next.activeSb = isTargetDecided ? null : cell;

      next.history = [...next.history, move];
      next.lastMove = { sb: sbIdx, cell };
      next.turn = by === 'X' ? 'O' : 'X';

      state = next;
    }
    return state;
  }
  ```
- **Rationale**:
  - Authoritative attribution: Uses `by` directly from the recorded move instead of assuming alternating `next.turn`.
  - Comprehensive target resolution: Recognizes both won sub-boards and drawn/full sub-boards as decided (`activeSb = null`), matching Ultimate Tic Tac Toe official rules.
  - Zero dropped moves: Valid recorded moves are never skipped due to transient active sub-board mismatches.

### 2. Macroboard Thumbnail Component (`ReplayThumbnail`)
- **Choice**: Build a lightweight `ReplayThumbnail` component that lazy-loads `supabaseService.matches.getMatchMoves(matchId)`, reconstructs the final state using `reconstructBoardState(moves, moves.length - 1)`, and renders:
  ```tsx
  <MetaBoard game={finalGameState} size={64} blueColor={blueColor} redColor={redColor} />
  ```
- **Rationale**: Reuses the tested `MetaBoard` visual component. It instantly communicates the outcome of the game (which sub-boards each player won and final winning lines) directly in the replay card.

### 3. Move Persistence in Web
- **Choice**: In `apps/web/src/app/play/page.tsx`, invoke `supabaseService.matches.saveMatchMoves(saved.id, moveRows)` immediately after `saveMatch` resolves, ensuring web replays have complete move records.

## Risks / Trade-offs

- **[Risk] Multiple network requests for replay cards on list mount** → *Mitigation*: Cache loaded moves in memory or load thumbnails asynchronously per card; `getMatchMoves` is indexed by `match_id` for fast response.
