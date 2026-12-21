# Spec Delta

## ADDED Requirements

### Requirement: Tournament Cancellation
The user SHALL be able to cancel a running local tournament. On cancellation the engine SHALL stop starting new matches, SHALL interrupt matches in progress within one second, SHALL discard interrupted matches without saving a replay, and SHALL return a `cancelled` outcome listing the matches completed so far. A cancelled tournament SHALL NOT upload standings.

#### Scenario: Cancelling mid-run
- **GIVEN** a running tournament with 4 workers and 20 of 60 games completed
- **WHEN** the user confirms "Cancel tournament"
- **THEN** within one second all workers stop, the 20 completed replays remain loadable, no replay is stored for interrupted games, and the outcome is `cancelled`

#### Scenario: No upload after cancel
- **GIVEN** a cancelled tournament
- **WHEN** the run resolves
- **THEN** no standings are sent to the backend

#### Scenario: Cancelling a finished tournament
- **GIVEN** a tournament that has already finished
- **WHEN** `cancel_local_tournament` is invoked with its id
- **THEN** the command fails with `notRunning` and nothing changes
