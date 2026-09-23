## 1. Translation Dictionaries Expansion

- [x] 1.1 Add all AI Builder block names and descriptions to `en.json` and `es.json` under `builder.blocks` and verify JSON syntax is valid.
- [x] 1.2 Add parameter keys, labels, and hints to `en.json` and `es.json` under `builder.params` and verify JSON syntax is valid.
- [x] 1.3 Add counter and comparison enum option translations to `en.json` and `es.json` under `builder.counters` and `builder.comparisons`.
- [x] 1.4 Add category names, actions, and toolbar labels to `en.json` and `es.json` under `builder.categories` and `builder.actions`.

## 2. Builder Components Localization

- [x] 2.1 Update `BlockPalette.tsx` to translate category headers, block names, and search/descriptions via translation hooks.
- [x] 2.2 Update `BlockNode.tsx` to render localized block titles, parameter summaries, and port badges.
- [x] 2.3 Update `ParamEditor.tsx` to translate parameter labels, hints, and dropdown option values dynamically.
- [x] 2.4 Update `BuilderToolbar.tsx`, `OutputNode.tsx`, and `ValidationPanel.tsx` to render localized action buttons and validation messages.

## 3. Verification and Compatibility

- [x] 3.1 Verify that changing language in Settings immediately updates the AI Builder palette, placed canvas blocks, and parameter dialogs in the running application.
- [x] 3.2 Run unit tests for AI blocks and IR compilation (`pnpm --filter @ultimate-tricki/desktop exec vitest run src/utils/__tests__/aiBlocks.test.ts src/utils/__tests__/aiBuilderCompile.test.ts`) and verify all 56 tests pass without regression.
- [x] 3.3 Run `pnpm --filter @ultimate-tricki/desktop exec tsc --noEmit` and verify 0 TypeScript errors.
