## Context

The existing tournament capability executes round-robin matches locally on a single machine via Tauri's Rust worker threads (`run_local_tournament`), persisting replays to SQLite and optionally uploading final summary standings to Supabase.

Users now require a distributed, multi-device online tournament system where players can create and join online tournaments, register uniquely signed AI models, execute pairings in a distributed fashion ("My AI vs Opponents"), publish match results to a shared realtime event bus, discover community models from the database, and spectate live matches on an animated board just like in the AI Laboratory.

See `proposal.md` for motivation and background.

## Goals / Non-Goals

**Goals:**
- Provide an Online Tournament Lobby displaying active, open, and historical tournaments with filter and creation controls.
- Enable players to register their custom AI models into an online tournament, signing each entry with their authenticated Supabase account (`creator_user_id`, `model_hash`, and a tournament-scoped participant ID).
- Support browsing both "My Agents" (locally created/owned models) and "Community Agents" (public AI models registered in the Supabase database).
- Implement a distributed round-robin architecture: Each client evaluates its own agent's pairings locally against opponent model IRs, streaming move events and publishing match outcomes to a shared Realtime Result Bus.
- Provide a Live Spectator view in the tournament dashboard that renders ongoing matches on an interactive board mirroring the AI Laboratory mini-match viewer.
- Preserve the existing offline local tournament mode for instant local testing without cloud dependencies.

**Non-Goals:**
- Running server-side headless Tauri/Rust execution clusters on cloud VMs (match computation remains client-side and distributed).
- Real-time video streaming of games (visualization relies on lightweight move coordinates over Supabase Realtime).
- Elimination of the local offline tournament workflow.

## Decisions

### 1. Database Schema for Online Tournaments & Result Bus
- **Decision:** Introduce a dedicated migration adding:
  - `online_tournaments`: id (uuid), title (text), host_id (uuid), max_participants (int: 2-16), status (`registering`, `in_progress`, `completed`, `cancelled`), created_at, started_at, completed_at.
  - `tournament_participants`: tournament_id (uuid), participant_id (uuid), user_id (uuid), model_hash (text), model_name (text), registered_at, signed_by (jsonb).
    - **1 Agent Per Person Constraint:** Enforce `CONSTRAINT uq_tournament_user UNIQUE (tournament_id, user_id)` at the database level and in the registration RPC, preventing a participant from submitting more than one model to the same tournament.
  - `tournament_matches`: match_id (uuid), tournament_id (uuid), player_x_id (uuid), player_o_id (uuid), winner (text: 'X' | 'O' | 'draw'), move_count (int), move_log (jsonb), reported_by (uuid), created_at.
  - Allow public read policy on `ai_models` (or models marked for community sharing) so participants can download opponent IRs to evaluate pairings locally.
- **Alternatives Considered:**
  - *Storing entire tournaments as a single JSON blob*: Rejected; relational tables with RLS allow atomic joins, real-time subscriptions, and tamper-resistant match reporting.

### 2. Distributed Execution Architecture ("My AI vs All Opponents") & Pure Local Processing Invariant
- **Decision:**
  - **Pure Local Execution Invariant:** Game simulation, AST evaluation, board validation, and move computation NEVER run on the cloud. There is no cloud backend service running match logic. The Supabase backend serves exclusively as a decentralized event bus (via Realtime channels) and state ledger (PostgreSQL tables).
  - When the tournament starts, the round-robin schedule generates pairings ($N \times (N - 1)$ matches).
  - Each connected participant client downloads the necessary opponent model IRs from `ai_models`.
  - The client runs the pairings where its own agent participates (`My AI vs Opponent 1`, `My AI vs Opponent 2`, etc.) using the native `CustomModelAgent` engine (`execute_ast_turn` or sub-tournaments) directly on their local machine.
  - Each completed match is posted to the database via `report_tournament_match` RPC and simultaneously broadcast over the Supabase Realtime channel `tournament:<id>`.
  - If a participant node disconnects, remaining active nodes or the host node can evaluate remaining pairings locally as fallbacks.
- **Alternatives Considered:**
  - *Single host node computes all matches for everyone*: Does not scale well and doesn't engage multi-device compute.
  - *Cloud edge function executes all ASTs*: Supabase edge functions have strict execution time limits and do not bundle the Rust Tauri native core. Pure local execution guarantees high performance and zero cloud compute cost.

### 3. Agent Explorer UI: "My Agents" vs "Community Agents"
- **Decision:**
  - Replace the single-list `ModelPicker` in tournament setup with a dual-tab `AgentExplorer`:
    - Tab 1: **My Agents** (local models from `localModelsStore` and models owned by the current user).
    - Tab 2: **Community Agents** (public models registered by other players in the database, displaying creator handle, rating, and description).
  - Users can preview the agent's architecture, test against it, or select it for tournament entry.

### 4. Realtime Result Bus & Live Match Spectator
- **Decision:**
  - Clients subscribe to `tournament:<tournament_id>` on Supabase Realtime.
  - Broadcasting channels stream:
    - `match:started` (pairing info: Model X vs Model O)
    - `match:move` (live move coordinate stream for visual animation)
    - `match:finished` (winner, final board, move count)
  - The `LiveMatchSpectator` component binds to these events and renders an interactive `UltimateBoard` with current sub-board highlighting, providing identical visual fidelity to the AI Laboratory.

## Risks / Trade-offs

- **[Risk] Conflicting Match Reports in Distributed Mode:**
  - Two nodes might report differing outcomes for the same match if non-deterministic blocks (like random tie-breaking) are evaluated separately.
  - **Mitigation:** Enforce deterministic seeds for tournament pairings based on `sha256(tournament_id + match_index)`. Alternatively, designate one player (e.g., Player X's node or the Tournament Host) as the authoritative evaluator for that specific pairing.
- **[Risk] Participant Disconnections:**
  - A player closing the app before their matches run could stall the tournament.
  - **Mitigation:** Implement a 30-second pairing timeout after which the tournament coordinator/host or an active peer reclaims and computes the pending match.
- **[Risk] High Realtime Event Volume:**
  - Rapid move streaming from multiple simultaneous matches could saturate websocket connections.
  - **Mitigation:** Throttle spectator move broadcasts to minimum 16ms intervals, and only broadcast moves for the actively watched spectator match; other matches publish only completion summaries.
