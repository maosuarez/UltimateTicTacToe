# Spec Delta

## MODIFIED Requirements

### Requirement: Client Post-Match Store Invalidation
Clients on desktop and web SHALL invalidate and re-fetch the current user's profile, recent matches, and global ranking in the central user store upon successful persistence of any completed match, whether the client saved it or the server archived it. For a server-archived online match, both players' clients SHALL refresh only after the server has stored the result, and every visible rating, including the sidebar, SHALL update without a page reload.

#### Scenario: Local or AI match completion updates user store
- **GIVEN** an in-progress game session where the user defeats an opponent
- **WHEN** the completed match is persisted to Supabase via `useSaveCompletedMatch` or web play handler
- **THEN** `fetchProfile`, `fetchRecentMatches`, and `fetchGlobalRanking` are invoked, updating the dashboard state with new win totals, rating, and recent match entry.

#### Scenario: Online match ends for both players
- **GIVEN** two signed-in players finishing an authoritative online match, each with a visible rating in the sidebar
- **WHEN** the server stores the result
- **THEN** both clients show the new rating in the sidebar and on Home without a reload

#### Scenario: Winning move arrives before the server has stored it
- **GIVEN** a player whose client receives the opponent's winning move over the relay before the server has archived the match
- **WHEN** the client refreshes the profile
- **THEN** it waits for the stored match, and does not leave the old rating on screen
