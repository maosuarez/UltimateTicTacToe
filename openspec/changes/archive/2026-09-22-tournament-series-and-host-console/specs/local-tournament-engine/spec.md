## MODIFIED Requirements

### Requirement: Round-Robin Match Orchestration
The engine SHALL execute a round-robin of series: every unordered pair of models SHALL play a series of N games, where N is the tournament's games-per-pairing setting (integer, minimum 10, default 10). Within a series the first player (X) SHALL alternate game by game, starting with the model listed first, so that each model plays X in ⌈N/2⌉ or ⌊N/2⌋ games of the series. A tournament of n models therefore plays exactly N·n·(n−1)/2 games.

#### Scenario: Two-player tournament schedule
- **GIVEN** a tournament with Model A and Model B and no games-per-pairing value supplied
- **WHEN** the games are orchestrated
- **THEN** the engine plays exactly 10 games between A and B, A plays X in games 1, 3, 5, 7 and 9, and B plays X in games 2, 4, 6, 8 and 10.

#### Scenario: Custom series length
- **GIVEN** a tournament with 3 models and games-per-pairing set to 12
- **WHEN** the games are orchestrated
- **THEN** the engine plays exactly 36 games (3 pairs × 12) and every model plays 24 games, 12 of them as X.

#### Scenario: Series length below the minimum
- **GIVEN** a tournament request with games-per-pairing set to 9
- **WHEN** the tournament is started
- **THEN** the engine rejects the request with an error naming the minimum of 10 and plays no game.

### Requirement: Result Aggregation and Upload
Upon completion of all scheduled games, the engine SHALL aggregate the results (wins, losses, draws) summed over every game of every series and upload the final standings to the cloud backend. The upload SHALL carry the games-per-pairing value, and the backend SHALL accept it only if the totals are consistent with a round-robin of series of that length.

#### Scenario: Tournament concludes
- **GIVEN** all games of a 2-model tournament with games-per-pairing 10 finish
- **WHEN** the engine compiles results
- **THEN** it generates a summary payload with total games 10, games-per-pairing 10 and per-model authorship from `signed_by`, in which each model's wins + losses + draws equals 10, and posts it to the Supabase backend.

#### Scenario: Inconsistent series totals are rejected
- **GIVEN** an upload claiming games-per-pairing 10 for 3 models but a model whose wins + losses + draws is not 20
- **WHEN** the backend validates it
- **THEN** the upload is rejected as invalid and nothing is stored.
