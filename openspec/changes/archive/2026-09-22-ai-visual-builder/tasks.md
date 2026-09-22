> **Implementation note (approved during apply).** The change `ai-engineer-mvp` had already
> shipped a React Flow builder, an `aiBuilderStore`, an IR v1 selector/scorer DAG and a Rust
> interpreter. To avoid a second parallel builder, this change was implemented as **IR v2 — an
> extension of that schema and a reuse of that canvas** rather than as the standalone files named
> below. The paths here also predate the monorepo layout. Mapping:
>
> | named below | actual target |
> |---|---|
> | `src/types/game.ts` AST types | `packages/types/src/ir.ts` |
> | `src-tauri/src/game/` AST types | `apps/desktop/src-tauri/src/agents/ir.rs` |
> | `src/stores/aiLabStore.ts` | `apps/desktop/src/stores/aiBuilderStore.ts` |
> | `src/services/astTranslationService.ts` | `apps/desktop/src/utils/aiBuilderCompile.ts` |
> | `BlockCanvas` / `BlockToolbox` in `src/components/ui/` | `components/builder/BuilderCanvas.tsx` / `BlockPalette.tsx` |
> | `src-tauri/src/ai_engine/execute_ast_turn` | `apps/desktop/src-tauri/src/agents/commands.rs` |
>
> IR v1 and v2 are both accepted on read, and the compiler emits the lowest version a graph fits,
> so already-registered models keep their canonical JSON and hash. Full schema:
> `openspec/changes/ai-visual-builder/design.md` plus the node/port tables in `ir.ts` / `ir.rs`.

## 1. Setup and Tooling

- [x] 1.1 Install `@xyflow/react` (React Flow) via `pnpm` and verify installation. *(Already a dependency at `^12.11.6` from `ai-engineer-mvp`; resolution verified, version unchanged.)*
- [x] 1.2 Define the AST types in `src/types/game.ts` and verify TypeScript compilation.
- [x] 1.3 Add matching AST types (`enum` and `struct`) in `src-tauri/src/game/` and verify Rust compilation (`cargo check`).

## 2. State Management and AST Translation

- [x] 2.1 Create `src/stores/aiLabStore.ts` to hold node and edge states, verifying store works via devtools. *(Extended `aiBuilderStore` for the v2 params; `devtools` still enabled. 12 store tests.)*
- [x] 2.2 Create `src/services/astTranslationService.ts` with a pure function `nodesToAST` that converts React Flow nodes to the JSON AST format, verifying with unit tests (`vitest`). *(Extended the pure `compileGraphToIr`; 33 tests, incl. determinism and the v1 golden-hash guard.)*

## 3. UI Component Construction

- [x] 3.1 Create `AILaboratory` page component in `src/pages/` with split layout structure and verify route rendering.
- [x] 3.2 Create `BlockCanvas` and `BlockToolbox` components in `src/components/ui/`, rendering basic React Flow nodes, and verify visual appearance. *(Extended `BuilderCanvas`/`BlockPalette`; toolbox is now collapsible and grouped Events/Sensors/Logic/Actions/Deciders/Scorers.)*
- [x] 3.3 Add connection logic between nodes on the canvas and trigger the `nodesToAST` service on change, verifying AST JSON appears in console or debug panel. *(Live AST shown in `AstDebugPanel`, not the console.)*

## 4. Backend Engine Integration

- [x] 4.1 Create a new Tauri IPC command `execute_ast_turn` in `src-tauri/src/ai_engine/` that accepts the JSON AST. Verify with unit tests passing a hardcoded AST. *(Added to `agents/commands.rs`; 6 real-IPC tests plus a shared `test-vectors/ipc/execute_ast_turn.args.json` fixture checked from both Rust and TS.)*
- [x] 4.2 Implement the AST parser/evaluator in Rust that evaluates Conditions and executes Actions against the game state. Verify with unit tests. *(Extended the existing `custom_model.rs` interpreter, preserving its never-illegal/never-panic/deadline guarantees.)*
- [x] 4.3 Connect the UI "Test Brain" button to invoke `execute_ast_turn` on a simulated mini-match board, verifying that the move is reflected visually. *(`useTestBrain` + the pure `runTestMatch` loop: canvas logic plays Blue via `execute_ast_turn`, `builtin.flat_mc.easy` plays Red, ~250ms per move. The repo has no DOM test environment, so the loop is verified by 6 unit tests on the pure stepper — alternation, legality, replay-equivalence, cancellation, illegal-move handling, error propagation — rather than by rendering.)*
