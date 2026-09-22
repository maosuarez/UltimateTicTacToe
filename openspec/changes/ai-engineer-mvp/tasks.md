## 1. Setup and Types

- [x] 1.1 Add `@xyflow/react` to `apps/desktop/package.json` and verify `pnpm install` succeeds.
- [x] 1.2 Add `tokio = { version = "1", features = ["rt", "rt-multi-thread"] }` and `rusqlite = { version = "0.31", features = ["bundled"] }` to `apps/desktop/src-tauri/Cargo.toml` and verify `cargo check`.
- [x] 1.3 Add `'ai-builder' | 'tournament'` to `ScreenName` in `packages/types/src/game.ts` and add corresponding entries/page components in `apps/desktop/src/App.tsx`.
- [x] 1.4 Define TypeScript discriminated unions and matching Rust `serde` enums for the JSON Intermediate Representation (IR) — including the top-level `signed_by` field — and verify compilation.
- [x] 1.5 Implement `apps/desktop/src-tauri/src/db.rs` to initialize SQLite in the app data directory on startup, create the `tournament_match_replays` table, and wire it into the Tauri builder.

## 2. Rust Backend Engine

- [x] 2.1 Implement `apps/desktop/src-tauri/src/agents/custom_model.rs` defining the JSON interpreter and a `CustomModelAgent` struct that implements the existing `Agent` trait.
- [x] 2.2 Add `start_custom_model_session(ir_json: String)` IPC command in `apps/desktop/src-tauri/src/lib.rs` that bypasses the registry to create a direct `CustomModelAgent` session.
- [x] 2.3 Implement the Local Tournament orchestrator in `apps/desktop/src-tauri/src/game/tournament.rs` using `tokio::task::spawn_blocking`, emitting `tournament-progress` and `tournament-move` events with a minimum **16ms delay** throttle.
- [x] 2.4 Persist the full ordered move log of each completed match to the SQLite table using `rusqlite`, and verify via tests.
- [x] 2.5 Expose a `get_match_replay(match_id: String)` IPC command returning the sequence for a match.

## 3. Frontend AI Builder UI

- [x] 3.1 Create `aiBuilderStore` in `apps/desktop/src/stores/aiBuilderStore.ts` to persist canvas state across screen navigations.
- [x] 3.2 Create `AiBuilderPage` React component using `@xyflow/react`, bound to the new store, and verify it renders.
- [x] 3.3 Add the starter set of AI block types to the canvas and verify drag-and-drop interactions work.
- [x] 3.4 Implement graph-to-IR compiler with real-time validation to prevent incompatible connections.
- [x] 3.5 Hook up save functionality: inject the `signed_by` field, persist locally, AND upload the model to Supabase (`supabaseService.models.registerModel`) so the server can record the model hash and timestamp.
- [x] 3.6 Implement the "Play against this model" flow: serialize the current IR, call `start_custom_model_session(ir_json)`, and navigate to the `game` screen, ensuring the canvas state survives in the Zustand store when the user returns.

## 4. Frontend Tournament Dashboard & Viewers

- [x] 4.1 Create `TournamentPage` to select models and initiate the tournament via IPC.
- [x] 4.2 Add event listeners for `tournament-progress` to update the dashboard UI in real-time.
- [x] 4.3 Add event listeners for `tournament-move` feeding a `FastForwardViewer` component, rendering via `requestAnimationFrame` without blocking Rust.
- [x] 4.4 Create `ReplayBrowser` component using `get_match_replay(match_id)` to step through completed matches.
- [x] 4.5 Add a Supabase service method to upload final tournament results, ensuring the server validates that each model's hash was registered by the claimed `creator_user_id`.

## 5. End-to-End Integration

- [ ] 5.1 Run a full manual integration test: build a model, test-play against it (verify screen navigation back and forth preserves canvas), save the model (verify server registration). Then load it into a tournament, watch the fast-forward visualization (verify no UI locking), review the replay from SQLite, and confirm results upload successfully with verified authorship.
