# Proposal

> Priority: **P1**. Source: two-player online match test 2026-12-18, problem 2. Order: 2 of 3 (ratings set). Depends on: `exclude-hotseat-matches-from-stats`, `refresh-rating-after-online-match`.

## Why

Every rated win gives +15 and every loss takes 10 points, whoever the opponent is (`_match_rating_delta`). Beating a beginner is worth as much as beating the best player, and each match adds 5 points to the total, so ratings rise over time. The Create page promises "±18", which is not what happens either. The app calls this number ELO, so it should behave like one.

> Decision (project owner, 2026-12-18): use a real Elo rating.

## What Changes

- Calculate the rating change on the server with the Elo formula, from both players' ratings at the moment the match ends.
- Store the change that was really applied in `matches.rating_change_x` and `rating_change_o`.
- Show the real change and new rating in the result window, and replace "±18" on the Create page with text that does not promise a number.
- Send the host's real rating when creating a room. Web sends 0 today, so the room list cannot show it.

## Non-goals

- Glicko, separate ratings per time control, seasons or rating decay.
- Recalculating past matches: current ratings are the starting point.
- Ratings for AI models or tournaments.

## Acceptance Criteria

- Two players at 1000: the winner gets +16 and the loser −16.
- A 1000 player who beats a 1200 player gets +24; a 1200 player who beats a 1000 player gets +8.
- A draw between 1000 and 1200 gives +8 and −8.
- A value sent by a client never changes the result.
- The result window, the profile and the database show the same numbers.
- `pnpm exec tsc --noEmit` and the tests pass in all three apps, and the SQL tests pass.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `cloud-backend`: adds the Elo calculation.
- `ui-design-system`: adds the rating change in the result.

## Impact

- A new migration for `_match_rating_delta`, `handle_match_rating_defaults` and `_apply_match_to_player`
- `supabase/tests/`
- Result windows and Create pages in web, desktop and mobile; room creation in the three apps
