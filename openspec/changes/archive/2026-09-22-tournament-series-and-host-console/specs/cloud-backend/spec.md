## ADDED Requirements

### Requirement: Series-Aware Tournament Persistence
The backend SHALL store, per online tournament, the games-per-pairing value (10 to 100) and the absence timeout in minutes (1 to 1440), both fixed at creation. Each recorded game SHALL be identified by its tournament, the X and O entries and its game index within the series, and a game SHALL be recorded at most once. Reports for a game index outside the series, or with an X/O assignment that does not match the alternation of the series, SHALL be rejected. The tournament SHALL complete, and its champion be chosen from the sum of all recorded games, once N·n·(n−1)/2 games are recorded. Local tournament result uploads SHALL be validated against series totals for the declared games-per-pairing.

#### Scenario: Recording a game of a series
- **GIVEN** an in-progress tournament with games-per-pairing 10 and entries A (entered first) and B
- **WHEN** A's owner reports game index 3 with A as X
- **THEN** the game is recorded once; a second identical report is an idempotent no-op, and a report of game index 3 with B as X is rejected as an invalid pairing.

#### Scenario: Completion after the last game of the last series
- **GIVEN** a 2-entry tournament with games-per-pairing 10 and 9 recorded games
- **WHEN** the 10th game is recorded
- **THEN** the tournament becomes completed and the champion is the entry with most wins over the 10 games, then most draws, then fewest losses, then earliest entry.

### Requirement: Host Takeover Authorization
The backend SHALL accept a game report from an account that does not own the game's X entry only if that account is the tournament host and the X entry's owner has been inactive for at least the tournament's absence timeout, measured from the tournament start or that owner's latest report, whichever is later. The report SHALL record the host as reporter. The backend SHALL NOT evaluate or simulate the game.

#### Scenario: Premature takeover rejected
- **GIVEN** an owner whose latest report was 2 minutes ago in a tournament with a 5-minute absence timeout
- **WHEN** the host reports one of that owner's games
- **THEN** the report is rejected as not authorized and nothing is recorded.

#### Scenario: Takeover of a game the host plays
- **GIVEN** an owner inactive for 6 minutes in a tournament with a 5-minute absence timeout
- **WHEN** the host reports a game in which the owner's entry is X and the host's entry is O
- **THEN** the report is accepted and recorded with the host as reporter.
