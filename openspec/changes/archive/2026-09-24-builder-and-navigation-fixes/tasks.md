## 1. AI Builder Palette Filters & Actions Count

- [x] 1.1 Update `TYPES` in `apps/desktop/src/components/builder/PaletteFilters.tsx` and `apps/desktop/src/components/builder/PaletteRail.tsx` to include `evaluator` and `move_check`, and verify that clicking each chip filters the catalog correctly.
- [x] 1.2 Verify that the Actions category (`key: 'actions'`) accurately contains the 4 action blocks (`play_center`, `play_corner`, `play_cell`, `random_move`) and that `{group.blocks.length}` updates dynamically; add test cases to `apps/desktop/src/components/builder/__tests__/BlockPalette.test.tsx`.

## 2. Model Guide Modal & Strategy Diagrams UX

- [x] 2.1 Update `.builder-guide` width in `apps/desktop/src/styles/builder.css` to `min(1080px, 95vw)` and adjust max-height/padding for comfortable viewing.
- [x] 2.2 Refactor `.guide-diagram`, `.guide-arrow`, and `.guide-block` styles in `apps/desktop/src/styles/builder.css` to use fixed arrow widths, `max-content` layout, generous padding, and sleek horizontal scrolling so diagram stages are never compressed.
- [x] 2.3 Verify `BuilderGuideModal` and diagram rendering in unit/component tests to ensure all block labels and arrows render without truncation.

## 3. Dynamic Sidebar Navigation & Match Teardown

- [x] 3.1 Refactor `visibleGameNavKeys` in `apps/desktop/src/App.tsx` to accept the current `screen`, ensuring:
  - While waiting in lobby: only `lobby` (+ `home`) is shown.
  - While actively playing: only `play` (+ `home`) is shown.
  - While match is finished on the game screen: `play` is shown.
  - When idle or leaving a finished match: only `create` and `join` (+ `home`) are shown.
- [x] 3.2 Wire match cleanup (`resetGame()`, `cleanupRoom()`) upon leaving the game screen when `gameWinner !== null` (including clicking "Home" in the sidebar and `onNavigateHome` in `ResultModal`).
- [x] 3.3 Apply equivalent lifecycle rules to `visibleGameNavHrefs` and `handleGoHome` in `apps/web/src/components/layout/Sidebar.tsx` and `apps/web/src/app/play/page.tsx`.
- [x] 3.4 Add comprehensive unit tests in `apps/desktop/src/__tests__/AppNav.test.tsx` (or update existing sidebar tests) and `apps/web/src/components/layout/__tests__/Sidebar.test.tsx` verifying exact nav item visibility at each stage of the match lifecycle.

## 4. Verification & Quality Gates

- [x] 4.1 Run TypeScript type check across the monorepo (`pnpm tsc --noEmit`) and verify zero errors.
- [x] 4.2 Run desktop and web test suites (`pnpm --filter @ultimate-tricki/desktop test` and `pnpm --filter @ultimate-tricki/web test`) and verify all test suites pass.
