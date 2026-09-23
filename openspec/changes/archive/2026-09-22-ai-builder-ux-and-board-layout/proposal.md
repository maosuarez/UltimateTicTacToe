## Why

Users configuring custom AI models in the visual builder currently face two primary usability hurdles:
1. Block connection requirements (inputs, outputs, allowed connection types, and arity) are not immediately clear from the block presentation, leading to confusion and invalid wiring.
2. There is no in-context guidance or demo interface showing a canonical working model configuration and explaining how blocks interconnect.

Additionally, the Ultimate Tic Tac Toe game grid (`UltimateBoard` / `SubBoard`) exhibits visual shifting and misalignment ("desfase") under certain viewport sizes and container layouts (including the game screen and lab mini-match), distorting sub-board proportions and cell borders.

## What Changes

- **AI Builder Block I/O Clarity**:
  - Enhance visual block nodes (`BlockNode`) and the palette with explicit visual badges and tooltips detailing input requirements (required types, arity: single, optional, multi) and output types.
  - Provide distinct color and shape indicators (circle for decider, diamond for scorer, triangle for condition) with visible labels directly indicating input and output contracts.
- **Model Info & Interactive Demo Guide ("i" Modal/Drawer)**:
  - Add an information action `(i)` adjacent to the model name in `BuilderToolbar`.
  - Open a dedicated guidance section/modal displaying a canonical example model (e.g. Heuristic Decider with Center Priority & Win Blocker) with an interactive or visual breakdown of how each block is configured and connected.
  - Allow users to inspect and optionally load or clone demo templates into the canvas.
- **Game Grid Layout & Alignment Stabilization**:
  - Refactor `UltimateBoard` and `SubBoard` grid geometry and CSS layout to enforce strict 1:1 square aspect ratio and uniform cell/sub-board spacing.
  - Eliminate layout shifts ("desfase") caused by inconsistent border widths, viewport height clipping (`calc(100vh - 220px)`), and unconstrained flex parents in `GamePage` and `LabMiniMatch`.

## Capabilities

### New Capabilities
<!-- None: all changes refine existing visual builder and UI design system capabilities -->

### Modified Capabilities
- `ai-engine/visual-builder`: Add requirements for explicit block input/output contract indicators and in-app model guide/demo modal.
- `ui-design-system`: Add requirements for stable 1:1 ultimate board grid geometry preventing sub-board misalignment and layout shifting.

## Impact

- Frontend desktop app:
  - `apps/desktop/src/components/builder/`: `BuilderToolbar.tsx`, `BlockNode.tsx`, `BlockPalette.tsx`, and a new `BuilderGuideModal.tsx` (or guide drawer).
  - `apps/desktop/src/components/game/`: `UltimateBoard.tsx`, `SubBoard.tsx`.
  - `apps/desktop/src/pages/`: `GamePage.tsx`, `AiBuilderPage.tsx`, `AILaboratoryPage.tsx`.
  - `apps/desktop/src/styles/`: `builder.css`, `globals.css`.
  - Localization files: `apps/desktop/src/locales/` for English and Spanish guide texts and block contracts.
- Dependencies: No new external dependencies required (leverages existing `@xyflow/react`, `lucide` icons, and i18n).
