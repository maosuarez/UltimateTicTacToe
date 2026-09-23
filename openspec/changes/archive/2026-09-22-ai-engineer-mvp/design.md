## Context

See proposal.md for motivation. The desktop application currently plays matches using three hardcoded AI models in Rust (`easy` via Flat Monte Carlo, `medium` and `hard` via Minimax with alpha-beta pruning). The `expert` MCTS tier specified in the ai-engine spec is not yet implemented. We are introducing a way for users to build models visually, a tournament engine to evaluate them at high speed with live visualization, match replay, and model authorship attribution.

## Goals / Non-Goals

**Goals:**
- Provide a drag-and-drop or block-building UI in React to construct AI logic.
- Serialize visual AI blocks into a strongly-typed JSON intermediate representation (IR).
- Implement an interpreter in Rust that reads the JSON IR and computes moves.
- Implement a Rust-based tournament orchestrator that emits per-move board state events to the frontend for fast-forward visualization.
- Introduce embedded SQLite as new local persistence infrastructure and persist the complete move log of every match for post-tournament replay.
- Sign every custom model with the creator's Supabase user account (`signed_by`) at save time, and register models server-side at save time for authorship integrity.
- Ensure type-safe IPC between the frontend builder/dashboard and the Rust backend.

**Non-Goals:**
- Supporting custom models in the web or mobile apps.
- Allowing arbitrary code execution (Python/JS) for custom models; this MVP restricts users to pre-defined functional blocks mapped to the IR.
- Fully specifying the block catalog and IR schema — the complete taxonomy of AI blocks, their composability rules, and the IR spec will be designed in a dedicated follow-up change focused exclusively on block design. This MVP establishes the canvas infrastructure, the IR transport mechanism, and the Rust interpreter scaffold with a minimal starter set of blocks sufficient for end-to-end validation.

## Decisions

**Decision 1: Visual Builder Implementation**
- *Choice*: Use `@xyflow/react` (the React 19-compatible successor to `reactflow`) to render the block canvas, restricted to a strictly validated set of node types.
- *Rationale*: Reusing a robust graph rendering library saves time compared to building drag-and-drop from scratch. `@xyflow/react` is the official evolution of `reactflow` and supports React 19, which the project uses (`react: ^19.1.0`).
- *Alternatives*: Legacy `reactflow` v11. Rejected: peer dependency conflict with React 19. Custom HTML5 Drag and Drop. Rejected due to complexity in line-drawing and canvas management.

**Decision 2: JSON Intermediate Representation (IR)**
- *Choice*: The frontend will compile the visual graph into a deterministic JSON Abstract Syntax Tree (AST). The model JSON includes a top-level `signed_by: { user_id: string, display_name: string }` field injected at save time from the active Supabase session. The complete IR schema (node types, port contracts, composability rules) will be fully specified in a dedicated follow-up change focused on block catalog design.
- *Rationale*: JSON is easily passed through Tauri IPC, and `serde_json` in Rust can strongly type the AST using discriminated unions (e.g., `enum AiNode { Heuristic(HeuristicParams), Selector(SelectorParams), ... }`). Embedding authorship in the model JSON keeps it self-describing. Deferring the full block catalog to a dedicated change lets this MVP focus on the infrastructure (canvas, IR transport, interpreter scaffold, tournament engine) while the block taxonomy gets the dedicated design attention it deserves.
- *Alternatives*: Generating Rust code or Python scripts. Generating scripts introduces heavy sandbox security risks and runtime dependencies. JSON parsing is safe and fast.

**Decision 3: Custom Model Integration via Agent Trait**
- *Choice*: Custom models are integrated into the existing Rust AI system by implementing a `CustomModelAgent` struct that implements the `Agent` trait defined in `apps/desktop/src-tauri/src/agents/contract.rs`. This struct holds the deserialized IR and delegates move computation to the JSON interpreter. The `AgentRegistry` in `apps/desktop/src-tauri/src/agents/registry.rs` gains a new `build_agent` branch for custom model IDs. Additionally, a new IPC command `start_custom_model_session(ir_json: String) -> String` accepts raw JSON IR (not an agent ID) and creates a session directly — enabling test-play from the builder without saving.
- *Rationale*: The Agent trait already provides session management, deadline enforcement, move validation, and lifecycle hooks. Reusing it avoids duplicating infrastructure. The separate `start_custom_model_session` IPC command avoids requiring a save-to-disk roundtrip for the test-play flow.
- *Alternatives*: Parallel execution path bypassing `AgentRegistry`. Rejected because it duplicates timeout handling, move validation, and session cleanup.

**Decision 4: Tournament Execution with Fast-Forward Visualization**
- *Choice*: The tournament engine is implemented entirely in Rust (`apps/desktop/src-tauri/src/game/tournament.rs`). The frontend issues a single `run_local_tournament(models)` IPC command. Rust runs matches using `tokio::task::spawn_blocking` (with `tokio` added as an explicit dependency in `Cargo.toml`) and emits two event types: `tournament-progress` (match-level: started/ended) and `tournament-move` (move-level: full board state after each move). The Rust side inserts a minimum **16ms delay** between consecutive `tournament-move` emissions to prevent event flooding. The frontend consumes events to render a fast-forward view of the active match.
- *Rationale*: Emitting one lightweight event per move is low-overhead IPC (~200 bytes). The 16ms floor aligns with one `requestAnimationFrame` tick at 60fps, ensuring the frontend can process each event within a single frame without building a growing backlog. The Rust side remains in control of pacing. `tokio` is added explicitly (rather than using `tauri::async_runtime`) for direct access to `spawn_blocking`, `JoinSet`, and other concurrency primitives needed by the tournament orchestrator.
- *Alternatives*: Pure headless mode (no frontend events). Rejected because it leaves the user with a blank, unresponsive experience during the tournament. Orchestrating moves in React. Rejected because of IPC overhead at scale.

**Decision 5: Embedded SQLite for Match Replay Persistence**
- *Choice*: Introduce `rusqlite` (with the `bundled` feature for zero external dependencies) as a new Rust dependency. On app startup, a `db::init(app_data_dir)` function creates or opens `tricki.db` in the Tauri app data directory and runs an idempotent `CREATE TABLE IF NOT EXISTS` for the `tournament_match_replays` table. The Rust tournament engine accumulates the full ordered move list for each match in memory. When a match ends, it is serialized as a JSON array and written to `tournament_match_replays`. The frontend replay browser reads from this table via an IPC `get_match_replay(match_id)` command.
- *Rationale*: SQLite is not currently present in the Tauri backend — this is new infrastructure. `rusqlite` with `bundled` is the most straightforward approach: it statically links SQLite, has no runtime dependencies, and is widely used in the Tauri ecosystem. Using `CREATE TABLE IF NOT EXISTS` avoids the complexity of a migration framework for a single table in the MVP.
- *Schema*:
  ```sql
  CREATE TABLE IF NOT EXISTS tournament_match_replays (
    id            TEXT PRIMARY KEY,
    tournament_id TEXT NOT NULL,
    model_x_id    TEXT NOT NULL,
    model_o_id    TEXT NOT NULL,
    result        TEXT NOT NULL,  -- 'x_wins' | 'o_wins' | 'draw'
    moves_json    TEXT NOT NULL,  -- JSON array of { sb, cell, player }
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );
  ```
- *Alternatives*: `tauri-plugin-sql`. Rejected because it adds an abstraction layer over what is a single-table, backend-only use case. `sled` or file-based JSON. Rejected because the existing spec already references SQLite and the desktop-native spec requires it for match persistence.

**Decision 6: Model Authorship and Server-Side Validation**
- *Choice*: The `signed_by` field in the model JSON uses the authenticated Supabase JWT `user_id`. At save time, the frontend also uploads the model IR to Supabase (via `supabaseService.models.registerModel(modelJson)`) which stores the model with a server-generated `model_hash` (SHA-256 of the IR JSON) and `registered_at` timestamp. When the cloud receives tournament results, it validates that each `model_hash` was registered by the claimed `creator_user_id` before persisting standings.
- *Rationale*: Server-side registration at save time closes the tamper window — a user cannot claim someone else's model because the server independently recorded who uploaded which hash. This is significantly stronger than pure client-side signing, without requiring complex cryptographic key management.
- *Alternatives*: Client-side only signing (original design). Insufficient for competitive events — any user could copy a JSON file and change `signed_by`. Full cryptographic signing with local private keys. Rejected as too complex for the target audience.

**Decision 7: Builder ↔ Game Navigation for Test-Play**
- *Choice*: The AI Builder canvas state (nodes, edges, viewport) is persisted in a dedicated Zustand store (`aiBuilderStore`) rather than local component state. When the user clicks "Play against this model", the current canvas IR is serialized, the game starts via `start_custom_model_session(ir_json)`, and the screen navigates to `game`. When the game ends and the user clicks "Back to Builder", the screen returns to `ai-builder` and the canvas restores from `aiBuilderStore`.
- *Rationale*: The desktop app uses state-driven screen routing (unmounting the current page on navigation). Without a Zustand store, the canvas state would be lost when navigating to `game`. Storing it in a dedicated store preserves it across screen transitions at negligible memory cost.
- *Alternatives*: Rendering the game as an overlay/modal on top of the builder. Rejected because it adds layout complexity and the game UI needs the full viewport. Using `sessionStorage`. Rejected because it requires serialization/deserialization of the full XY Flow graph on every transition.

**Decision 8: Builder Canvas Model (root selection, validation, compilation)**
- *Choice*: The canvas always contains one non-deletable, canvas-only **Model Output** node with a single `model` input of type Decider (`selector`). The Decider wired into it becomes the IR `root`; the node and its edge are not emitted in the IR. Canvas positions, selection and viewport live only in `aiBuilderStore`; the IR carries no layout data. A pure compiler (`apps/desktop/src/utils/aiBuilderCompile.ts`, `compileGraphToIr(graph, { name, signedBy })`) applies every rule of the Rust `IrModel::validate` (plus a builder-only model-name rule) and emits deterministic IR (nodes sorted by id, edges by `(from, to, to_port)`, fixed key order). Blocks not connected to Model Output are reported as warnings and left out of the IR. `signed_by` is passed in through `meta.signedBy` (null while unsigned); save (Phase 3B) injects it. Connections are checked before entering the graph by the pure `checkConnection` (self loop, unknown port, type mismatch, duplicate, cycle, port arity), wired to xyflow's `isValidConnection`; a rejected drop shows an inline error banner. Save is enabled only when the compiler reports no errors.
- *Rationale*: Making the root an explicit, visible target is the most discoverable model for non-programmers ("plug your final decision in here") and needs no extra "set as root" mode. Keeping compile/check logic in pure functions keeps them unit-testable and identical for the canvas and for test-play.
- *Notes*: Palette drag uses pointer events rather than HTML5 drag-and-drop, because Tauri's native file-drop handler (default on) breaks HTML5 DnD in the Windows webview; click-to-add remains available.

**Implementation notes (Phase 3B)**
- *Registration (Decision 6)*: migration `supabase/migrations/20260921000001_ai_models_registry.sql` creates `ai_models` (RLS, select-own only) and `register_ai_model(p_ir_json text, p_name text) -> jsonb {model_hash, registered_at}` (SECURITY DEFINER, `authenticated` only). The server hashes the UTF-8 bytes of `p_ir_json` as received (`sha256(convert_to(...))`), requires `signed_by.user_id = auth.uid()` and `p_name = ir.name`, is idempotent per user+hash and caps the JSON at 64 KiB. The client hashes the same string (`utils/aiModelHash.ts`) and treats a differing returned hash as an error. Server-side IR semantics are not validated (Rust `validate()` remains the authority); `signed_by.display_name` is cosmetic, only `user_id` is authoritative.
- *Save flow*: the model is written to the local library (`localModelsStore`, localStorage) first, then registered; a failed registration leaves it as `registeredRemotely: false` with a retry action. Guests are real anonymous Supabase users and can sign.
- *Test-play (Decision 7)*: the game store carries the serialized IR (`customModelIr`, mode `ai`); `useAIAgent` opens the session with `start_custom_model_session` on mount and stops it on unmount (same lifecycle as built-in AIs, safe under StrictMode and remounts). Play is enabled only when the graph compiles (Rust rejects IR that fails `validate()`), so "partially valid" canvases cannot be test-played. Test games are not saved to match history.

**Implementation notes (Phase 4B, task 4.5)**
- *Upload*: migration `supabase/migrations/20260921000002_tournament_results.sql` creates `tournament_results` / `tournament_standings` (RLS: submitter reads own uploads, a model's creator reads standings attributed to them; no write policies) and `submit_tournament_results(p_payload jsonb) -> jsonb` (SECURITY DEFINER, `authenticated` only). Codes: `NOT_AUTHENTICATED`, `INVALID_PAYLOAD` (shape, 2..20 unique standings, non-negative integers, per-model games = 2*(n-1), sum(wins) = sum(losses), total_matches = n*(n-1)), `UNREGISTERED_MODEL`, `CREATOR_MISMATCH`, `TOURNAMENT_ALREADY_SUBMITTED`. Everything is validated before any insert and rolled back on any error, so a rejected upload stores nothing. Stored creator and name come from `ai_models`, never from the payload; a composite FK `(model_hash, creator_user_id) -> ai_models` enforces this at table level.
- *Idempotency*: results are write-once per `tournament_id`. The same user re-sending identical numbers gets the stored record back (safe retry); anything else for an existing id is `TOURNAMENT_ALREADY_SUBMITTED`.
- *Client*: `supabaseService.tournaments.submitResults`, pure `buildResultsUpload(summary, registeredHashes)` (refuses unsigned or not-registered-online models before calling the server), and `useUploadTournamentResults()` -> `{ status, error, upload(summary), reset }`.
- *Known MVP limit*: match results come from the client and cannot be verified server-side; the arithmetic checks only reject impossible tables. Authorship (who created which model) is what the server guarantees.

**Implementation notes (Phase 4A, tasks 4.1-4.4)**
- *Run state*: `tournamentStore` (module-level, devtools) holds only low-frequency data: status (`idle|running|finished|error`), participants, matches (started/ended), progress, standings, followed match, summary, error. `start()` subscribes to the events BEFORE invoking `run_local_tournament` and detaches them in `finally` when the command settles (never on unmount), so the run and its state survive leaving the page; a second `start()` while running is a no-op. Progress transitions and standings are pure functions (`utils/tournamentLive.ts`); the command's summary replaces the event-derived match list at the end.
- *Fast-forward*: `tournament-move` events never touch React or Zustand. The service writes them into `services/tournamentFrameBuffer.ts`, which keeps only the newest frame per match (latest wins, stale frames ignored). `FastForwardViewer` (presentational, `components/game/`) polls a `readFrame` prop on every `requestAnimationFrame` and renders through `UltimateBoard` only when the frame changed; its loop is cancelled on unmount. The viewer follows ONE match: the first started match, sticky until it ends (then the most recently started running one), or any running match the user pins with "Watch".
- *Replays*: `get_match_replay` -> pure `buildReplayFrames` (game-core `reconstructBoardState`) -> `ReplayBrowser`/`ReplayPlayer` (first/prev/play/next/last, scrubber, 0.5x-10x). There is no command to list stored matches, so the browser lists only matches of the current session (from the run summary); replays remain in SQLite but cannot be browsed after an app restart.
- *Upload panel*: uses `useUploadTournamentResults`; it only auto-uploads when `buildResultsUpload` accepts every standing (all signed and registered), otherwise it shows the mapper's reason and makes no request. Errors offer "Retry upload"; success lists the models and creators of the accepted upload. Unsigned or unregistered models can still run.
- *Selection*: `useTournamentSetup` is held by `TournamentPage` so the ticked models survive a failed start. The picker offers "Register online" for signed-but-unregistered models (reuses `retryRegistration`).

## Risks / Trade-offs

- **Risk**: Infinite loops or excessively deep recursion in custom block models.
  → *Mitigation*: The frontend validation must prevent cyclical connections. The Rust interpreter must enforce a strict recursion depth limit and a timeout (e.g., 5 seconds per move).
- **Risk**: High CPU usage during local tournaments freezing the OS.
  → *Mitigation*: Rust will limit the thread pool used for tournaments and periodically yield, ensuring the system remains responsive.
- **Risk**: `tournament-move` event flood overwhelming the frontend event queue.
  → *Mitigation*: Rust inserts a minimum 16ms delay between consecutive `tournament-move` emissions, matching the `requestAnimationFrame` cadence. The frontend viewer drops frames gracefully if it falls behind but will never block Rust. A configurable skip-rate (e.g., emit every N moves) can be added if needed.
- **Risk**: Block catalog too limited or too complex for the event audience.
  → *Mitigation*: The full block catalog and IR schema are deferred to a dedicated follow-up change, allowing proper user testing and iteration before committing to a block taxonomy. This MVP validates the end-to-end infrastructure with a minimal starter set.
- **Risk**: Canvas state lost during test-play navigation.
  → *Mitigation*: Canvas state is held in `aiBuilderStore` (Zustand), surviving screen transitions.

## Migration Plan

1. Add `@xyflow/react` to `apps/desktop/package.json` via `pnpm add`.
2. Add `tokio = { version = "1", features = ["rt", "rt-multi-thread"] }` and `rusqlite = { version = "0.31", features = ["bundled"] }` to `apps/desktop/src-tauri/Cargo.toml`.
3. Implement `apps/desktop/src-tauri/src/db.rs`: SQLite initialization (`tricki.db` in app data dir) with `tournament_match_replays` table creation on startup. Wire into Tauri builder in `apps/desktop/src-tauri/src/lib.rs`.
4. Add Rust structures for the JSON IR (including `signed_by`) in `apps/desktop/src-tauri/src/agents/custom_model.rs`, implementing `CustomModelAgent: Agent`.
5. Add `start_custom_model_session(ir_json)` IPC command and wire it into `apps/desktop/src-tauri/src/lib.rs`.
6. Add `'ai-builder' | 'tournament'` to `ScreenName` in `packages/types/src/game.ts`. Add navigation entries and page components in `apps/desktop/src/App.tsx`.
7. Implement the frontend builder UI (`apps/desktop/src/pages/AiBuilderPage.tsx`) with `signed_by` injection on save and server-side model registration.
8. Create `aiBuilderStore` in `apps/desktop/src/stores/` to persist canvas state across navigation.
9. Add the "Play against this model" test-play button to the AI Builder, wiring the canvas IR into the existing single-player game loop via `start_custom_model_session`.
10. Implement the tournament orchestrator in Rust (`apps/desktop/src-tauri/src/game/tournament.rs`), emitting `tournament-progress` and `tournament-move` events with 16ms throttling, and persisting match replays to SQLite.
11. Implement the fast-forward viewer and replay browser in React (`apps/desktop/src/pages/TournamentPage.tsx`, `apps/desktop/src/components/game/FastForwardViewer.tsx`).
12. Verify against existing AI models by recreating them as custom models (e.g., recreating the `easy` AI using blocks).

## Testing Notes (Rust IPC + block-behavior hardening)

- `apps/desktop/src-tauri/src/ipc_tests/` (`mod.rs` + `contract.rs`, `#[cfg(test)]`-only, added `tauri = { version = "2", features = ["test"] }` to `[dev-dependencies]`) drives every command (`start_custom_model_session`, `request_move`, `stop_agent_session`, `list_agents`/`start_agent_session` regression, `run_local_tournament`, `get_match_replay`) through Tauri's real IPC dispatch (`tauri::test::mock_builder` + `get_ipc_response`) instead of calling Rust functions directly, and captures `tournament-progress`/`tournament-move` events via `Listener::listen_any`. `contract.rs` cross-checks the shared fixtures in `/test-vectors/ipc/` against the real types/commands; a parallel Vitest suite (`apps/desktop/src/services/native/__tests__/ipcContract.test.ts`) checks the same fixtures from the TypeScript side.
- **Enabling change**: `run_local_tournament`'s `TauriHost` (and the command itself) were generalized from the `Wry`-defaulted bare `AppHandle` to `AppHandle<R: tauri::Runtime>`, so they can be driven by `tauri::test::MockRuntime` too. `run_tournament` itself needed no change (it already took `Arc<dyn TournamentHost>`). Production still monomorphizes to `Wry`; behavior is unchanged.
- **Finding**: `capabilities/default.json` declares no permission manifest for this app's own commands (only for the `opener`/`dialog`/`updater`/`process` plugins). Tauri v2 only enforces its command ACL for plugin commands or non-local origins (`has_app_acl_manifest || !is_local`, see `tauri::webview::Webview::on_message`); since this app has no app-level ACL manifest and every real request originates from the webview's own local origin, its custom commands are reachable unconditionally today. This is not a bug in the current desktop-only, no-remote-content setup, but it means none of these commands are actually access-controlled — worth an explicit `permissions/` manifest if remote content is ever loaded in the same webview.
- `agents::custom_model::tests` gained per-block behavior tests (exact scoring for `prefer_center`/`prefer_corner`/`random_noise`, `best_scored` argmax/tie/zero-weight, `win_or_block` exact fallback delegation, a constructed 2-ply trap showing `minimax` depth matters, `flat_monte_carlo` reliability) and a seeded `head_to_head_strength_table` test (prints a W/L/D table with `--nocapture`) asserting only generous-margin relations. Finding: `best_scored[prefer_center]` alone is not measurably better than `random_move` (200-game sample: 85W-90L-25D) — it has no blocking or threat awareness, unlike the composed `win_or_block`/`minimax` models.
