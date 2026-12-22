## RENAMED Requirements

- FROM: `### Requirement: Desktop-Only Availability`
- TO: `### Requirement: AI Availability by Platform`

## MODIFIED Requirements

### Requirement: AI Availability by Platform
The built-in opponents (`easy`, `medium`, `hard`) SHALL be available in `apps/desktop`, computed by the Rust engine, and in `apps/mobile`, computed on the device by a TypeScript port in `apps/mobile/src/services/ai`. Custom models and Python agents SHALL be available only in `apps/desktop`. Web (`apps/web`) SHALL NOT surface AI opponent selection UI, invoke AI move computation, or bundle any port of the engine.

#### Scenario: Game mode selection on web
- **GIVEN** a user starts a new game in the web app
- **WHEN** the mode selection UI is rendered
- **THEN** only local PvP and online multiplayer are offered; no AI difficulty option is present.

#### Scenario: Shared packages contain no AI logic
- **GIVEN** `packages/game-core` and `packages/types`
- **WHEN** their contents are inspected
- **THEN** they contain no Minimax, MCTS, or heuristic-evaluation implementation, and no dependency on `src-tauri`'s AI module.

#### Scenario: Both engines play alike
- **GIVEN** the positions in `test-vectors/ai-moves.json`
- **WHEN** the Rust and the mobile test suites ask the `medium` and `hard` bots for a move without a time limit
- **THEN** both engines return the move recorded in the vectors

#### Scenario: Future AI-on-web request
- **GIVEN** a future request to offer an AI opponent on web
- **WHEN** that work is scoped
- **THEN** it requires a separate proposal that decides where the engine runs.
