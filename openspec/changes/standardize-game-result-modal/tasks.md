## 1. Desktop ResultModal Extraction & Surface Theming

- [ ] 1.1 Create `apps/desktop/src/components/game/ResultModal.tsx` adhering to the $\le 150$ lines rule, featuring an opaque layered surface (`backgroundColor: 'var(--surface)'`, outcome-based radial glow, `boxShadow: 'var(--shadow-lg)'`, `border: '1px solid var(--border)'`), and export it from `apps/desktop/src/components/game/index.ts`. Verify type check passes with `pnpm --filter @ultimate-tricki/desktop tsc --noEmit`.
- [ ] 1.2 Replace the inline modal definition in `apps/desktop/src/App.tsx` with the extracted `ResultModal` component. Verify that `App.tsx` compiles and line count is reduced.
- [ ] 1.3 Fix the undefined `var(--bg-2)` token in `apps/desktop/src/components/ui/ActiveMatchBlockedModal/index.tsx` by replacing it with `var(--surface)`. Verify with `pnpm --filter @ultimate-tricki/desktop tsc --noEmit`.

## 2. Match Outcome Logic & Testing

- [ ] 2.1 Update outcome mapping in `apps/desktop/src/pages/GamePage.tsx` so vs-AI matches correctly trigger `'defeat'` when the AI bot wins and `'victory'` when the player wins. Verify logic via manual inspection and TypeScript validation.
- [ ] 2.2 Write comprehensive component tests in `apps/desktop/src/components/game/__tests__/ResultModal.test.tsx` testing victory, defeat, draw rendering, winner badges, stats calculations, and `Escape` key listener dismissal. Verify tests pass with `pnpm --filter @ultimate-tricki/desktop test ResultModal`.

## 3. Web Platform Parity & Verification

- [ ] 3.1 Create `apps/web/src/components/game/ResultModal.tsx` and integrate it into `apps/web/src/app/play/page.tsx`, replacing the minimal 320px inline result dialog with the standardized result modal. Verify with `pnpm --filter @ultimate-tricki/web tsc --noEmit`.
- [ ] 3.2 Replace `var(--bg-2)` with `var(--surface)` in `apps/web/src/components/ui/ActiveMatchBlockedModal/index.tsx`. Verify with `pnpm --filter @ultimate-tricki/web tsc --noEmit`.
- [ ] 3.3 Run full workspace type check and test suites (`pnpm tsc --noEmit` and `pnpm test`) to verify all platforms compile and pass without regressions.
