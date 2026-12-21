# Spec Delta

## ADDED Requirements

### Requirement: Elo Rating Calculation
The database SHALL calculate rating changes for rated online matches with the Elo formula: expected score `1 / (1 + 10^((opponent − own) / 400))`, K = 32, and a score of 1 for a win, 0.5 for a draw and 0 for a loss. It SHALL use both ratings as they are when the match ends, round to the nearest integer, and give the opponent the exact opposite change. A rating SHALL NOT fall below 100.

#### Scenario: Equal ratings
- **GIVEN** two players rated 1000
- **WHEN** one of them wins a rated match
- **THEN** the winner gets +16 and the loser −16

#### Scenario: Lower-rated player wins
- **GIVEN** Player X rated 1000 and Player O rated 1200
- **WHEN** Player X wins a rated match
- **THEN** Player X gets +24 and Player O −24

#### Scenario: Higher-rated player wins
- **GIVEN** Player X rated 1200 and Player O rated 1000
- **WHEN** Player X wins a rated match
- **THEN** Player X gets +8 and Player O −8

#### Scenario: Draw between different ratings
- **GIVEN** Player X rated 1000 and Player O rated 1200
- **WHEN** a rated match ends in a draw
- **THEN** Player X gets +8 and Player O −8

#### Scenario: Rating floor
- **GIVEN** a player rated 105 who would lose 16 points
- **WHEN** the match ends
- **THEN** their rating becomes 100 and the stored change is −5, while the opponent keeps their full gain

### Requirement: Server-Only Rating Changes
The database SHALL ignore any rating change supplied by a client, and SHALL store in the match the change it really applied to each player. Two matches that end at the same time SHALL NOT overwrite each other's rating changes.

#### Scenario: Client supplies a change
- **GIVEN** a match row that arrives with a rating change of +500
- **WHEN** it is inserted
- **THEN** the stored and applied change is the calculated one, or zero if the match is unrated

#### Scenario: Simultaneous finishes
- **GIVEN** one player whose two matches end at the same moment
- **WHEN** both are stored
- **THEN** the final rating includes both changes
