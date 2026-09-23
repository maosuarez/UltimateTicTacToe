## Context

See `proposal.md` for the motivation. The AI Builder is a node-based visual programming environment for designing custom heuristic evaluation and decision models in Ultimate Tic Tac Toe. Its catalog in `aiBlocks.ts` defines labels, descriptions, and parameter definitions for all supported AST node types.

## Goals / Non-Goals

**Goals:**
- Provide complete Spanish and English localization for all AI Builder block labels, descriptions, parameter names, hints, and option menus.
- Ensure that switching languages reactively updates all open node cards on the canvas and in the toolbox without re-initializing the canvas or resetting user block placements.
- Preserve 100% backward compatibility for IR generation, serialization, AST validation, and test suites.

**Non-Goals:**
- Do not translate internal identifiers (`IrNodeType`, `IrPortType`, `IrCounter`, `IrComparison`, `NumericParamKey`).
- Do not translate Python or Rust internal AST compiler logs.

## Decisions

**1. Dynamic Translation Keys with English Default Fallbacks**
- *Decision*: In `BlockNode.tsx`, `BlockPalette.tsx`, and `ParamEditor.tsx`, wrap label/description accesses with `t('builder.blocks.<type>.label', { defaultValue: block.label })` and equivalent keys for params and options.
- *Rationale*: Keeps `aiBlocks.ts` as a pure, static configuration module without tying its imports directly to React hooks or runtime i18n initialization, avoiding circular dependencies and keeping unit tests on `BLOCK_INFO` intact.
- *Alternatives Considered*: Making `BLOCK_INFO` a function that accepts `t: TFunction`. This would complicate non-React contexts and compile utilities that inspect `BLOCK_INFO`.

**2. Comprehensive Dictionary Structure (`builder` namespace)**
- *Decision*: Group all builder strings under a unified `"builder"` key in `en.json` and `es.json`:
  - `builder.categories`: Deciders, Scorers, Conditions, Rules.
  - `builder.blocks.<nodeType>`: `label` and `description`.
  - `builder.params.<paramKey>`: `label` and `hint`.
  - `builder.counters.<counterKey>`: human-friendly label for each counter.
  - `builder.comparisons.<compKey>`: human-friendly label for each comparison operator.
  - `builder.actions`: Save, Compile, Test, Reset, Export.
  - `builder.validation`: Validation status and error messages.

## Risks / Trade-offs

- [Risk] **Text Overflow in Fixed-width Node Cards**: Spanish translations can be 20-30% longer than English strings, potentially clipping in parameter inputs or node titles.
  - *Mitigation*: Ensure `BlockNode` and `ParamEditor` utilize flex-wrap or auto-height containers and responsive width budgeting.
