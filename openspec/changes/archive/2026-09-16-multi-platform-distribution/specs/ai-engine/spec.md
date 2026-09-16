## ADDED Requirements

### Requirement: Desktop-Only Availability
The AI engine (all difficulty tiers: `easy`, `medium`, `hard`, `expert`) SHALL be available only in `apps/desktop`. Web (`apps/web`) and mobile (`apps/mobile`) builds SHALL NOT surface AI opponent selection UI, SHALL NOT invoke AI move computation, and SHALL NOT bundle a WASM, JS, or any other client-side port of the Minimax/MCTS engine.

#### Scenario: Game mode selection on web
- **GIVEN** a user starts a new game in the web app
- **WHEN** the mode selection UI is rendered
- **THEN** only local PvP and online multiplayer are offered; no AI difficulty option is present.

#### Scenario: Shared packages contain no AI logic
- **GIVEN** `packages/game-core` and `packages/types`
- **WHEN** their contents are inspected
- **THEN** they contain no Minimax, MCTS, or heuristic-evaluation implementation, and no dependency on `src-tauri`'s AI module.

#### Scenario: Future AI-on-web request
- **GIVEN** a future request to offer an AI opponent on web or mobile
- **WHEN** that work is scoped
- **THEN** it requires a separate proposal introducing a server-side engine, not a client-side port of the desktop engine.
