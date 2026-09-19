## Context

Online multiplayer matches currently store match results only upon game completion from the host client. Match clocks run using unsynchronized local intervals (`setInterval` ticking `gameStore`), making them vulnerable to tab throttling in browsers, clock manipulation, and state loss when a player closes or refreshes the page. Resignation is handled as a local reset without guaranteed atomic cloud notification, and active matches cannot be discovered or resumed across multiple devices or reloads.

See `proposal.md` and the delta specifications in `specs/` for behavioral requirements and motivation.

## Goals / Non-Goals

**Goals:**
- Implement server-authoritative timekeeping using PostgreSQL timestamps and atomic RPC transactions to eliminate clock desynchronization, tab-throttling drift, and time cheats.
- Create atomic database functions in Supabase (`submit_online_move`, `resign_online_match`, `claim_online_timeout`, `get_active_match`) that enforce game state transitions in single ACID transactions.
- Establish an explicit, synchronized surrender/resignation flow across all clients with persisted match records and termination reasons.
- Enable automatic active match detection and seamless cross-device resumption for authenticated users across Web and Desktop clients.
- Provide reliable local clock reconciliation that synchronizes client countdowns against authoritative server time banks and server timestamps.

**Non-Goals:**
- Rewriting the local vs. local or AI bot gameplay loops to require internet connectivity (offline/local modes remain 100% client-driven and offline-first).
- Implementing spectator streaming architecture (focus is strictly on the 2 match participants).
- Complex server-side sub-second clock lag compensation / pre-move queuing (turn-based clock reconciliation with authoritative timestamping is sufficient for Ultimate Tic Tac Toe).

## Decisions

### 1. Atomic PostgreSQL RPCs vs. Serverless Webhook Relay
- **Decision:** Execute move validation, clock deductions, turn switches, and resignation handling inside PostgreSQL functions with `ROW LEVEL SECURITY` and `SELECT ... FOR UPDATE` row locks.
- **Rationale:** Supabase PostgreSQL provides transactional ACID guarantees natively. Placing authoritative clock math (`now() - last_turn_started_at`) inside Postgres transactions guarantees consistency without requiring a standalone Node/Rust game server daemon for basic turn verification.
- **Alternatives Considered:**
  - *Stateless client relay only*: Rejected because it allows client-side clock tampering and loses state on refresh.
  - *Dedicated custom stateful WebSocket server*: Higher infrastructure cost and maintenance; PostgreSQL RPCs combined with Supabase Realtime / WebPubSub provide the same guarantees within the existing stack.

### 2. Active Match Schema & Real-Time Move Ledger
- **Decision:** Extend `public.matches` to track `status` (`'in_progress'`, `'finished'`, `'abandoned'`), `time_remaining_x`, `time_remaining_o`, `current_turn`, `last_turn_started_at`, and `termination_reason`. Moves are committed immediately to `public.match_moves` upon validation.
- **Rationale:** Ensures every move is instantly persisted. If either client crashes, reloads, or switches devices, the complete match state is reconstructible deterministically by fetching the match and its move ledger.
- **Alternatives Considered:**
  - *Ephemeral Redis cache*: Adds another infrastructure dependency; PostgreSQL with proper indexes handles active matches with minimal latency.

### 3. Client Clock Reconciliation Model
- **Decision:** The frontend maintains a local 1-second countdown for UI smoothness, but anchors its calculations to `{ serverTimeRemaining, lastServerTimestamp }` received from the server.
- **Formulas:**
  $$\Delta t = \lfloor (\text{Date.now()} - T_{\text{client\_sync}}) / 1000 \rfloor$$
  $$\text{displayTime} = \max(0, \text{serverRemaining} - \Delta t)$$
- When the window regains focus (`visibilitychange` event), or a new move is acknowledged, the client reconciles against the latest authoritative time.

### 4. Cross-Device Match Recovery via Active Match Guard
- **Decision:** Integrate `useActiveMatchGuard` with `supabaseService.matches.getActiveMatch()`. Upon user login or app initialization, the app queries for any match where `(player_x_id = auth.uid() OR player_o_id = auth.uid()) AND status = 'in_progress'`.
- **Flow:** If an active match exists, the user is automatically reconnected to the room, board history is re-played via `boardUtils`, and the game UI transitions directly into `'playing'` state.

### 5. Resignation & Flag Fall Integration
- **Decision:** `FlagModal` invokes `useOnlineGame.sendResign()`, which calls `supabaseService.matches.resignMatch(matchId)`. The RPC marks the match finished and broadcasts a `player_resigned` event.
- **Outcome:** The resigning client sees defeat by resignation; the opponent immediately receives the resignation broadcast and sees victory by resignation.

## Data Flow & Architecture

```
[User Action: Move / Resign]
           │
           ▼
   [useOnlineGame Hook]
           │
     ┌─────┴───────────────────────────────┐
     ▼                                     ▼
[Supabase RPC: submit_online_move]   [WebSocket / Realtime Broadcast]
     │ (Atomic Transaction)                │ (Instant UI Notification)
     ├─ Lock match row (FOR UPDATE)        │
     ├─ Server timestamp deduction         ▼
     ├─ Append to match_moves         [Opponent Client Hook]
     ├─ Check win / draw / timeout         │
     └─ Commit                             ▼
           │                         [Reconcile Clock & Board]
           ▼
[Supabase Realtime Event]
```

## Risks / Trade-offs

- **[Risk]** Database latency during rapid moves in fast blitz games (e.g. 1-minute time control).
  → **Mitigation:** PostgreSQL RPC execution takes <15ms; the client applies optimistic UI updates locally while awaiting RPC/realtime confirmation.
- **[Risk]** Client clock drift if user's OS clock is skewed.
  → **Mitigation:** Client measures relative elapsed monotonic duration ($\Delta t$) from the moment of packet arrival rather than comparing absolute wall-clock times.
- **[Risk]** Opponent abandons match without resigning or moving.
  → **Mitigation:** The active player or system can invoke `claim_online_timeout` once the server-measured turn duration exceeds the opponent's remaining time bank, cleanly terminating the match as a timeout forfeit.
