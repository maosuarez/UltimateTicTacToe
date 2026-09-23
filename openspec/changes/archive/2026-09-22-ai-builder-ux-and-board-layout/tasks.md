## 1. AI Builder Block I/O Clarity & Visual Badges

- [x] 1.1 Enhance `BlockNode.tsx` with explicit category tags, output contract badges, and redesigned input port rows with type icons and arity indicators; verify on canvas.
- [x] 1.2 Update `BlockPalette.tsx` items to show input/output requirement badges before dragging; verify visual appearance in palette.
- [x] 1.3 Add localization keys for block contracts, arities, and guide texts in `apps/desktop/src/locales/en.json` and `es.json`; verify translations render correctly.

## 2. Model Guide & Canonical Demo Modal

- [x] 2.1 Define canonical demo model template in `aiBuilderGraph.ts` with Heuristic Decider, Center Priority, and Block Opponent Win scorers; verify AST compilation succeeds.
- [x] 2.2 Create `BuilderGuideModal.tsx` showing the pipeline architecture breakdown, the visual diagram of the demo model, and a "Load Demo Model" button; verify modal appearance.
- [x] 2.3 Integrate `BuilderGuideModal` into `BuilderToolbar.tsx` via an info button `(i)` placed adjacent to the model name input; verify click opens modal.
- [x] 2.4 Implement canvas loading logic in `BuilderGuideModal` that confirms before replacing non-empty canvas state and populates the demo model; verify nodes appear on canvas.

## 3. Board Grid Layout Stabilization (Fixing "desfase")

- [x] 3.1 Refactor `SubBoard.tsx` to replace percentage padding with fixed sizing, enforce `box-sizing: border-box`, and prevent cell border shifts on hover/last-move; verify cell dimensions remain invariant.
- [x] 3.2 Refactor `UltimateBoard.tsx` grid style to guarantee strict 1:1 square geometry and uniform sub-board gaps; verify sub-board grid alignment.
- [x] 3.3 Update board host containers in `GamePage.tsx`, `LabMiniMatch.tsx`, and `ReplayPage.tsx` to prevent vertical clipping and squashing under varying viewport sizes; verify in desktop viewports.

## 4. Testing & Verification

- [x] 4.1 Run automated unit tests across `packages/game-core` and `apps/desktop` (`pnpm test`); verify all existing and new tests pass.
- [x] 4.2 Run TypeScript verification (`pnpm tsc --noEmit`); verify zero type errors across the workspace.
