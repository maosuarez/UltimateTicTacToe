## Context

See `proposal.md` for the motivation. The current AI engine is purely text/code-based (Rust and Python sandbox), requiring technical knowledge. We need a visual builder that outputs an AST (Abstract Syntax Tree) which can be bridged safely and performantly across the Tauri IPC boundary to the existing engine.

## Goals / Non-Goals

**Goals:**
- Provide a responsive UI using a diagramming library (e.g., React Flow or Blockly) that generates a standardized JSON AST.
- Define a strict JSON schema for the AST to guarantee type safety in both TypeScript (frontend) and Rust (backend).
- Build a parsing and execution layer in Rust capable of running the AST logic against `Game` state to produce a move.

**Non-Goals:**
- Do not implement visually complex 3D block rendering (stick to flat 2D blocks).
- Do not support arbitrary loop constructs that could cause infinite loops on the Rust side without strict limits.

## Decisions

### 1. Library Selection: Blockly vs React Flow
**Decision:** Use `reactflow` (or standard `blockly` wrapper for React). Given the structured nature of our blocks (event -> condition -> action), Blockly is structurally more rigid and better suited for code generation, but React Flow gives us complete styling control within our Tailwind design system. *We will proceed with a React Flow based node-graph* as it integrates natively with React 19 and Zustand without iframe hacks or heavy vanilla DOM manipulation.
**Alternatives considered:** Google Blockly (excellent code gen, but harder to style to match our "Dark-First Precision Design").

### 2. AST Structure and IPC Contract
**Decision:** The AST will be represented as a Discriminated Union in TypeScript and a tagged enum in Rust via `serde`.
```typescript
type ASTNode = 
  | { type: 'Condition', sensor: string, operator: string, value: any, trueBranch: ASTNode, falseBranch?: ASTNode }
  | { type: 'Action', command: 'PlayCenter' | 'PlayRandom' | 'PlayCoords', args?: any };
```
**Alternatives considered:** Sending Python string code directly from the UI. *Rejected* because it's prone to syntax errors from UI bugs; sending a structured AST is safer and allows the Rust engine to evaluate it natively.

### 3. State Management
**Decision:** A new Zustand store `useAILabStore` will manage the nodes, edges, and the live compilation of the AST. It will leverage `service-agent` principles by keeping the translation logic in a pure service (`astTranslationService.ts`).

## Risks / Trade-offs

- **Risk:** Infinite loops or extremely deep nested blocks causing stack overflows in Rust during evaluation.
  - **Mitigation:** The Rust parser will enforce a maximum AST depth (e.g., 50 levels) and a maximum execution step count per turn.
- **Risk:** High UI complexity managing node states.
  - **Mitigation:** Strictly adhere to Unidirectional Data Flow; React Flow will only dispatch actions to the Zustand store.
