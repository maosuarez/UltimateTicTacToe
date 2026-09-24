## Why

Users have identified four usability issues and navigation bugs affecting the AI Builder and the game navigation flow:
1. In the AI Builder block palette, the filter chips at the top only include Deciders, Scorers, and Questions, omitting the new Evaluator and Move Check types introduced in the glass-box strategy update.
2. Confusion exists regarding whether the "Actions" category counter accurately reflects available action blocks and dynamically updates.
3. In the "How AI models work" guide modal (`BuilderGuideModal`), the two strategy flow diagrams (`BuilderGuideDiagram` and `BuilderSearchDiagram`) are cramped in a narrow modal (`760px`) with short, compressed scroll areas that obscure diagram block details and connections.
4. When a match finishes and the user navigates away (e.g. clicks "Home"), the sidebar retains obsolete navigation buttons (`play`, `create`, `join`, `lobby` all shown together) instead of cleanly resetting to the default initial state (`create` and `join`). During active gameplay or when waiting in a lobby, redundant options (`create` and `join`) should also be hidden so only the relevant view (`lobby` when waiting, `play` when playing) appears.

## What Changes

- **AI Builder Palette Filters**:
  - Add `evaluator` ("Evaluators") and `move_check` ("Move Checks") to the palette filter chips in `PaletteFilters.tsx` and quick-expand shortcuts in `PaletteRail.tsx`.
  - Ensure filter chips properly filter the catalog and dynamically display matching blocks across all 5 IR port types.
- **Actions Counter Clarification & Verification**:
  - Verify and document that the Actions category (`key: 'actions'`) accurately contains its 4 action blocks (`play_center`, `play_corner`, `play_cell`, `random_move`) and its header badge count dynamically updates based on active filters and search queries.
- **"How AI models work" Guide Modal Expansion**:
  - Enlarge `BuilderGuideModal` max-width (from `760px` to `min(1080px, 95vw)`) to give diagrams ample room to breathe.
  - Redesign diagram container `.guide-diagram` with generous padding, larger column gaps, clearer block labels, and comfortable horizontal scroll styling when overflowing.
- **Dynamic & Clean Sidebar Navigation Lifecycle**:
  - Refine `visibleGameNavKeys` in desktop `App.tsx` and `visibleGameNavHrefs` in web `Sidebar.tsx` to handle screen context and game lifecycle:
    - **Waiting in lobby**: Show only `Current Lobby` (`lobby`) along with `Home`. Hide `Create Game`, `Join Game`, and `Play`.
    - **Actively playing**: Show only `Play` (`play`) along with `Home`. Hide `Create Game`, `Join Game`, and `Current Lobby`.
    - **Finished match on game screen**: Keep `Play` accessible while the user remains on the game screen reviewing the final result.
    - **Navigating away from finished match**: When leaving the game screen after a game ends (or clicking "Home" from the finished game/result banner), automatically reset the finished game state (`resetGame()`, `cleanupRoom()`) and transition sidebar options cleanly back to `Create Game` and `Join Game`.

## Capabilities

### Modified Capabilities
- `visual-ai-builder`: Add filter chips and rail shortcuts for Evaluators and Move Checks, verify dynamic category counts for Actions, and widen the "How AI models work" guide modal and diagrams for readability.
- `ui-design-system`: Update sidebar navigation rules to dynamically show only the contextually relevant game actions (lobby when waiting, play when playing, create/join when idle or after leaving a completed game).

## Impact

- **Desktop App**: `apps/desktop/src/App.tsx`, `apps/desktop/src/components/builder/PaletteFilters.tsx`, `apps/desktop/src/components/builder/PaletteRail.tsx`, `apps/desktop/src/components/builder/BuilderGuideModal.tsx`, `apps/desktop/src/styles/builder.css`, `apps/desktop/src/components/game/ResultModal.tsx`.
- **Web App**: `apps/web/src/components/layout/Sidebar.tsx`, `apps/web/src/app/play/page.tsx`.
- **Tests**: Add/update tests covering palette filter chips, guide diagram rendering, and sidebar navigation visibility states across game lifecycles.
