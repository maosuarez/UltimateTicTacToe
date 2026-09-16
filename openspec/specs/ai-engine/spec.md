# AI Engine Specification

## Purpose
Defines the algorithms, difficulty tiers, heuristic evaluation functions, and execution parameters for computer opponents in Ultimate Tic Tac Toe.

## Requirements

### Requirement: Multi-Tiered AI Difficulties
The AI engine SHALL offer four distinct difficulty tiers tailored to varying player proficiencies:
1. `easy`: Random legal move with 30% heuristic bias towards immediate wins.
2. `medium`: Minimax algorithm with depth 3, guaranteeing immediate win capture and single-turn threat blocking.
3. `hard`: Minimax algorithm with Alpha-Beta pruning (depth 5) and tactical position evaluation.
4. `expert`: Monte Carlo Tree Search (MCTS) executing 1,000–5,000 simulations using UCB1 selection ($C = \sqrt{2}$).

#### Scenario: Tactical Evaluation Scoring
- **GIVEN** evaluating a non-terminal board state in Minimax
- **WHEN** computing heuristic scores
- **THEN** scores are awarded for won sub-boards (+100/-100), two-in-a-row alignment (+10/-10), center control (+5/-5), and terminal victory (+10000/-10000).

### Requirement: Asynchronous Non-Blocking Execution
All AI calculations in the desktop app SHALL run within Rust worker threads (`tokio::task::spawn_blocking`) to ensure the frontend main thread maintains a constant 60 FPS without input stutter.

#### Scenario: AI Response Timing
- **GIVEN** an AI turn begins
- **WHEN** calculation completes in less than 200ms
- **THEN** an artificial delay of 200ms is applied to provide natural pacing before returning the move.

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
