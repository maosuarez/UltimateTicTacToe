## ADDED Requirements

### Requirement: Online Tournament Persistence and Community Model Discovery
The Supabase backend SHALL provide schema tables, RLS policies, and RPC functions for managing online tournament rooms, participant rosters, community model discovery, and distributed match result reporting.

#### Scenario: Discovering registered community AI models
- **GIVEN** an authenticated user looking for opponent models in tournament or lab views
- **WHEN** querying registered public AI models
- **THEN** the system returns models registered in `ai_models` with creator profile attribution, allowing users to select them as tournament opponents.

#### Scenario: Creating and joining online tournament rooms
- **GIVEN** an authenticated user
- **WHEN** invoking the `create_online_tournament` RPC or joining via `join_online_tournament`
- **THEN** the tournament record and participant entries are created with RLS enforcement and broadcast via Supabase Realtime to subscribers, strictly enforcing a unique constraint of at most one registered model per user per tournament.

#### Scenario: Ingesting match results into the tournament bus
- **GIVEN** a completed match between two participant models
- **WHEN** the evaluating client submits the match result via `report_tournament_match`
- **THEN** the server verifies participant model signatures, records the match outcome, and updates current tournament standings.

#### Scenario: Zero cloud game logic execution
- **GIVEN** an active online tournament in progress
- **WHEN** inspecting cloud backend activities and database functions
- **THEN** the backend executes zero move simulations, board evaluations, or AI decisions; all calculations are received strictly as completed reports from participant client nodes.
