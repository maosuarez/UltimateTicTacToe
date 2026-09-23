## Context

The Visual AI Builder allows players to visually design AI decision-making brains using a node graph mapped to an Abstract Syntax Tree (AST). Currently, block nodes and the block palette lack prominent visual signifiers for their input and output requirements. In addition, new users have no in-canvas guide or interactive demo showing a canonical, valid configuration.

Concurrently, the Ultimate Tic Tac Toe game board component (`UltimateBoard` and `SubBoard`) experiences layout drift and cell shifting ("desfase") in match and lab views due to percentage-based padding, dynamic border thickness during last-move/active states, and viewport-constrained flex parents without rigid aspect ratio containment.

See `proposal.md` for motivation and background.

## Goals / Non-Goals

**Goals:**
- Provide clear visual indicators for input and output contracts on every canvas block node (`BlockNode`) and palette item (`BlockPalette`).
- Add an information `(i)` button adjacent to the model name in `BuilderToolbar` that toggles a comprehensive Model Guide & Demo modal (`BuilderGuideModal`).
- Display a canonical demo architecture (e.g. Heuristic Decider with Center and Block Win Scorers) with visual configuration instructions and an action to load the demo template into the canvas.
- Fix grid shifting ("desfase") in `UltimateBoard` and `SubBoard` by using fixed gap/padding units, inset borders, and robust square containment across `GamePage`, `LabMiniMatch`, and `ReplayPage`.

**Non-Goals:**
- Modifying the underlying AST schema or Rust IR parser (the existing IR format is fully maintained).
- Adding new block types to the engine in this change.
- Creating an external video tutorial or online documentation website.

## Decisions

### 1. Visual Block Port Clarity and Indicators
- **Decision:** Enhance `BlockNode` and `BlockPalette` with explicit I/O badges:
  - Header: Displays block role tag (`Decider`, `Scorer`, `Condition`) and clear `Output: <Type>` chip.
  - Ports: Each input row renders a distinct shape icon (circle, diamond, triangle), clear port name, type chip, and arity pill (e.g., `Required: 1 Scorer` or `Multi: 1-4 Scorers`).
  - Palette: Palette items will display compact meta tags `IN: ...` and `OUT: ...` so users know what connects before dragging.
- **Alternatives Considered:**
  - *Showing contracts only on hover / tooltips*: Rejected because users need immediate glanceable clarity when constructing pipelines.

### 2. Model Guide and Demo ("i" Section)
- **Decision:** Implement `BuilderGuideModal` accessible from an info icon `(i)` button right next to the model name in `BuilderToolbar`:
  - Section 1: **Architecture Overview**: Explains the hierarchical data flow: Decider (Root) $\leftarrow$ Scorers $\leftarrow$ Conditions.
  - Section 2: **Interactive / Visual Canonical Example**: Diagrams a functional "Smart Heuristic" model with exact parameters and connections.
  - Section 3: **Template Action**: A "Load Demo Model" button that loads the example nodes into `aiBuilderStore` (prompting confirmation if nodes already exist).
- **Alternatives Considered:**
  - *Popover tooltip*: Too small to show an example graph and explain multi-block configuration.
  - *Separate guide page*: Breaks canvas flow and context; modal/drawer keeps user in the builder.

### 3. Rigid 1:1 Board Grid Geometry
- **Decision:**
  - In `SubBoard.tsx`, replace `padding: '5%'` with a fixed pixel padding (`padding: 6px`) to eliminate sub-pixel rounding errors that vary across browser renderers and resolutions.
  - Replace cell outline shifting (`border: isLast ? '1px ...' : '1px transparent'`) with a uniform border width and inset shadows (`box-sizing: border-box`), ensuring cell bounding boxes remain completely invariant regardless of state changes.
  - Wrap the board in `GamePage` and `LabMiniMatch` in a robust container enforcing `aspect-ratio: 1 / 1`, `max-width: 100%`, and `max-height: 100%` with `min-height: 0` and `min-width: 0` to prevent flex parent overflow.
- **Alternatives Considered:**
  - *SVG-based board layout*: Overkill; CSS Grid with rigid pixel gaps and invariant box-sizing solves the shifting without rewriting component logic or breaking DOM event handling.

## Risks / Trade-offs

- **[Risk]** Loading the canonical demo model might overwrite unsaved user work on the canvas.
  - **Mitigation**: Present a clear confirmation dialog if the canvas currently contains user nodes before populating the template.
- **[Risk]** Adding detailed I/O indicators to `BlockNode` could increase node vertical height on the canvas.
  - **Mitigation**: Use compact typography, clean CSS badges, and tight padding consistent with the existing design tokens.
- **[Risk]** Board aspect-ratio adjustments could alter layout on narrow vertical screens.
  - **Mitigation**: Use `min(100%, 100cqh)` or `min(100%, calc(100vh - ...))` with centered grid alignment to ensure the board scales gracefully without cropping controls.
