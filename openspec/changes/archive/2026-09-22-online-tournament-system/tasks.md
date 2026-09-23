## 1. Database Migration & Shared Contracts

- [x] 1.1 Create Supabase migration `supabase/migrations/20260923000001_online_tournaments.sql` with `online_tournaments`, `tournament_participants` (enforcing `UNIQUE (tournament_id, user_id)` for 1 agent per person), `tournament_matches`, RLS policies, and RPCs (`create_online_tournament`, `join_online_tournament`, `report_tournament_match`); verify migration syntax.
- [x] 1.2 Extend `packages/types/src/tournament.ts` and `models.ts` with online tournament models, participant signed-entry types, and realtime result bus event payloads; verify `pnpm tsc --noEmit`.
- [x] 1.3 Add community discovery read policy to `public.ai_models` to permit downloading public registered models for tournament pairing execution; verify policy via migration script.

## 2. Cloud Service & Realtime Result Bus

- [x] 2.1 Implement `onlineTournaments` sub-service in `supabase.service.ts` providing methods for creating rooms, querying available tournaments, and joining with a signed model; verify service unit test.
- [x] 2.2 Implement Realtime Result Bus subscriber in `apps/desktop/src/services/tournamentBus.service.ts` for broadcasting and receiving `match:started`, `match:move`, and `match:finished` events; verify bus event test.
- [x] 2.3 Implement client-side distributed match runner in `apps/desktop/src/stores/tournamentStore.ts` that executes pairings for the user's agent 100% locally on the native engine (no cloud execution) and publishes outcomes to the result bus; verify runner logic with unit tests.

## 3. Agent Explorer: My Agents & Community Pool

- [x] 3.1 Create `AgentExplorer.tsx` component with tabbed navigation: "My Agents" (local & user-created) and "Community Agents" (database registry); verify component renders both sources.
- [x] 3.2 Add model detail inspection card in `AgentExplorer` displaying model author, hash, description, and "Select for Tournament" action; verify selection interactions.

## 4. Tournament Lobby & Live Spectator UI

- [x] 4.1 Create `OnlineTournamentLobby.tsx` displaying available rooms with status filters, participant counters, and join buttons; verify lobby list renders.
- [x] 4.2 Create `CreateTournamentModal.tsx` allowing hosts to configure room parameters and select their initial agent entry; verify modal creation flow.
- [x] 4.3 Create `LiveMatchSpectator.tsx` embedding `UltimateBoard` to stream active matches with real-time move highlights and player cards; verify visual parity with AI Laboratory.
- [x] 4.4 Refactor `TournamentPage.tsx` with top tab navigation switching between "Online Tournaments", "Local Test Mode", and the active "Tournament Dashboard"; verify navigation across views.

## 5. Verification & Testing

- [x] 5.1 Run test suite across `packages/game-core` and `apps/desktop` (`pnpm test`); verify all existing and new tournament tests pass.
- [x] 5.2 Run workspace typecheck (`pnpm tsc --noEmit`); verify clean build with zero TypeScript errors.
