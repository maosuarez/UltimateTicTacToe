## Context

See `proposal.md` for motivation and background.

Currently:
1. `apps/desktop/src/components/builder/PaletteFilters.tsx` and `PaletteRail.tsx` hardcode `TYPES` to `['all', 'selector', 'scorer', 'condition']` and `['selector', 'scorer', 'condition']`, leaving out `evaluator` and `move_check`. Although `PORT_INFO`, localized strings (`builder.ports.evaluatorPlural`, `builder.ports.move_checkPlural`), and `.palette-type-chip.evaluator` / `.move_check` CSS exist, users cannot click filter chips to see them.
2. The "Actions" category (`key: 'actions'`) in `PALETTE_GROUPS` holds 4 action blocks: `play_center`, `play_corner`, `play_cell`, `random_move`. Its badge count is rendered as `<span className="palette-count">{group.blocks.length}</span>`, dynamically derived from `filterPaletteGroups`. We need to ensure tests and documentation verify that its count is always accurate.
3. `BuilderGuideModal.tsx` has a narrow container (`width: min(760px, 100%)`). In `BuilderSearchDiagram.tsx`, 6 stages of blocks and arrows are forced into this container with a small scroll viewport, resulting in clipped text and poor visibility.
4. `visibleGameNavKeys` in `apps/desktop/src/App.tsx` and `visibleGameNavHrefs` in `apps/web/src/components/layout/Sidebar.tsx` unconditionally return all four options (`play`, `create`, `join`, `lobby`) whenever `gameWinner !== null`. Because clicking "Home" (or navigating away) does not call `resetGame()`, the finished game state remains frozen in the store, and the sidebar permanently displays all 4 buttons instead of resetting to `create` and `join`. Additionally, during active play or lobby waiting, redundant options should not appear.

## Goals / Non-Goals

**Goals:**
- Add `evaluator` and `move_check` to `TYPES` in `PaletteFilters.tsx` and `PaletteRail.tsx`.
- Formally verify and lock down the action block count (4 blocks) and dynamic category count filtering in unit tests.
- Expand `BuilderGuideModal` width (`min(1080px, 95vw)`), improve `.guide-diagram` layout, padding, column gap, block typography, and horizontal scrollbar styling.
- Update sidebar navigation logic so that:
  - While waiting in lobby: only `Current Lobby` (+ `Home`) is visible.
  - While in active game: only `Play` (+ `Home`) is visible.
  - When game finishes: while on the game view, `Play` remains visible to inspect results; upon navigating away from the game view (e.g. to `Home`), `resetGame()` and `cleanupRoom()` are executed, and the sidebar cleanly switches back to `Create Game` and `Join Game`.

**Non-Goals:**
- Changing IR compiler or execution contracts in Rust/Web.
- Redesigning the entire sidebar visual layout or adding new navigation routes.
- Changing game board rules or move validation algorithms.

## Decisions

### Decision 1: Complete Port Types in Filter Chips and Rail Shortcuts
- **Choice**: Extend `TYPES` in `PaletteFilters.tsx` to `['all', 'selector', 'scorer', 'condition', 'evaluator', 'move_check'] as const` and `PaletteRail.tsx` to `['selector', 'scorer', 'condition', 'evaluator', 'move_check'] as const`.
- **Rationale**: All translations and CSS tokens (`var(--rose)`, `var(--violet)`) already exist in the codebase. This immediately unblocks users from filtering by the two new block types.
- **Alternatives Considered**: Drop filter chips in favor of free-text search only. Rejected because visual chip-based filtering is much faster and more intuitive for block categories.

### Decision 2: Verify Actions Category Count and Filtering
- **Choice**: Confirm `PALETTE_GROUPS` contains the 4 action blocks (`play_center`, `play_corner`, `play_cell`, `random_move`). In `PaletteCategory.tsx`, verify that `{group.blocks.length}` updates dynamically based on the active filter. Add explicit unit test coverage in `BlockPalette.test.tsx` verifying the Actions category count is 4 when unfiltered and updates appropriately when filtered.
- **Rationale**: Keeps the architecture reactive without manual counter tracking or desynchronization.

### Decision 3: Modal Container & Diagram Sizing
- **Choice**:
  - In `apps/desktop/src/styles/builder.css`: Increase `.builder-guide` width from `min(760px, 100%)` to `min(1080px, 95vw)`.
  - Update `.guide-diagram` with `padding: 18px 20px`, `gap: 12px`, custom styled scrollbar (`scrollbar-width: thin`), and `min-width: max-content` for the diagram flow so child blocks maintain adequate spacing and never crush labels.
  - Give `.guide-arrow` a fixed `width: 48px` instead of `flex: 1; min-width: 72px` to prevent excessive horizontal stretching while keeping arrows distinct.
- **Rationale**: Solves the tight horizontal clipping and short scrollbar issue completely while looking modern and spacious.

### Decision 4: Context-Aware Sidebar Navigation and Match Teardown
- **Choice**:
  - In `apps/desktop/src/App.tsx`:
    - Refactor `visibleGameNavKeys` to accept `screen: ScreenName`:
      ```typescript
      function visibleGameNavKeys(
        isActive: boolean,
        gameWinner: Player | 'draw' | null,
        roomCode: string | null,
        phase: string,
        screen: ScreenName,
      ): Set<string> {
        // If actively waiting in lobby:
        if (roomCode !== null && phase === 'lobby') {
          return new Set(['lobby']);
        }
        // If match is active:
        if (isActive && gameWinner === null) {
          return new Set(['play']);
        }
        // If match finished but user is still on the game screen:
        if (gameWinner !== null && screen === 'game') {
          return new Set(['play']);
        }
        // Idle or navigated away from finished game:
        return new Set(['create', 'join']);
      }
      ```
    - When `screen` changes away from `'game'` (`screen !== 'game'`) while `gameWinner !== null`, call `resetGame()` and `cleanupRoom()` to release match resources and clear winner state.
    - Also update `onNavigateHome` in `ResultModal` to ensure `resetGame()` and `cleanupRoom()` are invoked when returning home directly from the modal.
  - In `apps/web/src/components/layout/Sidebar.tsx` and `apps/web/src/app/play/page.tsx`:
    - Apply equivalent logic to `visibleGameNavHrefs(isActive, gameWinner, roomCode, phase, pathname)`.
    - In `handleGoHome`, call `useGameStore.getState().resetGame()` alongside `cleanupRoom()`.
- **Rationale**: Strictly ensures unidirectional data flow and satisfies the user requirement: when waiting in lobby -> only lobby; when playing -> only play; when game ends and user leaves the view -> clean return to create/join.

## Risks / Trade-offs

- **[Risk]**: User navigates from active game to Home temporarily to check profile or settings, and might lose their game.
  - **Mitigation**: Active game teardown is ONLY triggered when `gameWinner !== null` (i.e., the game has officially concluded). During an active match (`isActive && gameWinner === null`), navigating to Home preserves the active game, and the sidebar continues showing the "Play" button so the user can easily return.
- **[Risk]**: Reconnect or temporary network disconnect while playing.
  - **Mitigation**: Network store reconnection logic is independent and unaffected because `isActive` and `gameWinner` are guarded.
