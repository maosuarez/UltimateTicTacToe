# Spec Delta

## ADDED Requirements

### Requirement: Casual Matches Leave Ratings Unchanged
The server SHALL store whether each online match is rated when it starts, and SHALL use that stored value when the match ends, however it ends. A casual match SHALL be saved in the history and statistics of both players with a rating change of zero.

#### Scenario: Casual match ends
- **GIVEN** a casual private match between players rated 1000 and 1200
- **WHEN** one of them wins, resigns, times out or abandons
- **THEN** both ratings stay the same, the match is stored with zero changes, and wins and losses are updated

#### Scenario: Resumed casual match
- **GIVEN** a casual match in progress
- **WHEN** a player reloads and resumes it
- **THEN** it is still shown as casual and ends without rating changes
