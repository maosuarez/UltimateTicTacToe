## Why

The AI Builder interface currently displays all block definitions, parameter names, descriptions, hints, and counter/comparison options in hardcoded English. Following the introduction of the i18n framework in the application, we must internationalize the AI Builder block catalog so that users can construct and configure custom AI models in both English and Spanish seamlessly.

## What Changes

- Internationalize the complete AI Builder block catalog (`BLOCK_INFO`), including block names, descriptions, parameter labels, hints, and enum options (comparisons and counters).
- Update the AI Builder UI components (`BlockPalette`, `BlockNode`, `ParamEditor`, `OutputNode`, `ValidationPanel`, `BuilderToolbar`, `BuilderWorkspace`) to use translation hooks instead of hardcoded strings.
- Add English (`en.json`) and Spanish (`es.json`) translation entries for all 14+ AI Builder blocks, parameter keys, category labels, validation messages, and tooltips.
- Ensure dynamic language switching in settings immediately reflects across the AI Builder canvas, palette, and parameter controls without requiring a model reload.

## Capabilities

### Modified Capabilities

- `ui-design-system`: Internationalization requirement added for the Block Canvas Interface and AI Builder block definitions, parameter descriptors, and option labels.

## Impact

- **UI / Config Files**: `apps/desktop/src/config/aiBlocks.ts`, `apps/desktop/src/components/builder/*`, `apps/desktop/src/pages/AiBuilderPage.tsx`.
- **Localization Files**: `apps/desktop/src/locales/en.json` and `apps/desktop/src/locales/es.json`.
- **Performance / State**: Pure visual representation changes; IR compilation, AST validation, and serialization contracts remain strictly identical and untranslated to guarantee backend execution parity.
