## Why

The current tournament capability only operates locally on a single machine, requiring all competing AI models to reside on the same computer. Users need the ability to create, discover, and join online tournaments from multiple devices and user accounts, submitting their own signed AI models, running matches distributed across participant nodes ("My AI vs Opponents"), publishing match results through a shared bus, and watching ongoing matches live in real-time.

## What Changes

- **Online Multiplayer Tournament Lifecycle**:
  - Ability to create online tournaments (name, participant limits, public/private) or join open tournaments across devices.
  - Retain local offline tournaments for local testing and quick iteration.
- **Signed Model Registration with Tournament-Scoped ID (1 Agent per Person)**:
  - Each participant registers their AI model into the tournament, binding a unique tournament participant ID signed with the creator's authenticated Supabase user account (`signed_by` + `model_hash` + `user_id`).
  - Strict 1 agent per person rule: Each authenticated participant account may enter at most one agent per tournament room.
- **Distributed Match Execution & Result Bus (Strict Local Processing)**:
  - Strict local processing invariant: The cloud backend (Supabase) acts purely as an event broker and ledger; it never executes AI ASTs, game moves, or match simulations.
  - Distributed round-robin architecture: A participant's node computes their own agent's pairings locally against opponent models downloaded from the database/registry.
  - A shared realtime result bus (via Supabase Realtime and RPCs) ingests match outcomes from participant clients, validating signatures and compiling tournament standings and the final champion.
- **Agent Browser & Community Pool**:
  - Tournament setup interface allowing players to view and select from "My Agents" (created locally/registered by the user) and "Community Agents" (public AI models registered in the database by other players).
- **Live Match Spectator Viewer**:
  - Integrated live spectator viewer in the tournament dashboard that renders ongoing matches move-by-move on an interactive board, mirroring the live preview in the AI Laboratory.

## Capabilities

### New Capabilities
- `online-tournaments`: Defines online tournament room creation, participant joining with signed models, distributed client pairing evaluation, and realtime result bus synchronization.

### Modified Capabilities
- `cloud-backend`: Adds tables, RLS policies, and RPCs for online tournament rooms, participant rosters with signed model hashes, community model discovery, and verified match result submissions.
- `ui-design-system`: Defines tournament views including the Online Tournament Lobby, Create Tournament flow, Agent Explorer tabs ("My Agents" vs "Community Agents"), and Live Match Spectator board preview.

## Impact

- **Database / Backend (`supabase/migrations/`)**:
  - New tables: `online_tournaments`, `tournament_participants`, `tournament_match_events`.
  - RPCs for tournament creation, registration, and realtime result bus ingestion.
  - Policy update on `public.ai_models` to permit discovering registered community models.
- **Shared Types (`packages/types/src/`)**:
  - New types in `tournament.ts` and `models.ts` for online tournaments, participant records, distributed match pairings, and realtime event payloads.
- **Desktop & Web Clients**:
  - `apps/desktop/src/pages/TournamentPage.tsx`: Rebuilt with multi-tab navigation (Online Tournaments Lobby, Create Tournament, Local Test Tournament, Active Dashboard).
  - `apps/desktop/src/components/tournament/`: New components `OnlineTournamentLobby.tsx`, `CreateTournamentModal.tsx`, `AgentExplorer.tsx`, and `LiveMatchSpectator.tsx`.
  - `apps/desktop/src/services/supabase.service.ts`: Integration with tournament tables and Supabase Realtime channels for the result bus.
  - `apps/desktop/src/stores/tournamentStore.ts`: Extended state for online tournament lifecycle, active room, and realtime spectatorship.
