## 1. Replay Engine Reconstruction & Move Continuity

- [x] 1.1 Refactor `reconstructBoardState` in `packages/game-core/src/boardUtils.ts` to attribute moves to `move.by`, handle target sub-board completion (`winner !== null || cells.every(c => c !== null)`), and eliminate move skipping; verify with unit tests.
- [x] 1.2 Add unit tests in `packages/game-core/src/__tests__/boardUtils.test.ts` covering sequential replay reconstruction across drawn boards, completed sub-boards, and out-of-order inferences; verify with `pnpm --filter @ultimate-tricki/game-core test`.

## 2. Web Match Moves Persistence Parity

- [x] 2.1 Update match completion handler in `apps/web/src/app/play/page.tsx` to invoke `supabaseService.matches.saveMatchMoves(saved.id, moveRows)` alongside `saveMatch`; verify match moves are persisted in `public.match_moves`.
- [x] 2.2 Verify web game replay player correctly steps forward and backward through all recorded moves without state jumps.

## 3. Visual Macroboard Thumbnail for Replay Cards

- [x] 3.1 Implement a `ReplayThumbnail` component using `MetaBoard` in `apps/desktop/src/pages/ReplaysPage.tsx`, replacing the generic gradient placeholder with a miniature 3×3 macroboard preview of the final board state.
- [x] 3.2 Update web saved replays list in `apps/web/` to render `ReplayThumbnail` with matching design tokens and responsive fallback loading state.
- [x] 3.3 Verify responsive rendering and fallback state when match moves are loading or unavailable.

## 4. Verification & Validation

- [x] 4.1 Run monorepo typecheck via `pnpm tsc --noEmit` and confirm zero TypeScript errors.
- [x] 4.2 Test stepping forward and backward through completed matches in both desktop and web replay viewers to verify smooth move continuity.
