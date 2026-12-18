# Design

## Context

See proposal.md - Why. `_apply_match_to_player` both aggregates statistics and applies the rating. Statistics can only be rebuilt from `public.matches`, which holds every saved match.

## Goals / Non-Goals

**Goals:** correct future and existing statistics in one migration.

**Non-Goals:** a separate set of statistics for local play.

## Decisions

- **Filter in the trigger, not in the clients.** Three clients insert matches, and old desktop versions stay in use. A server rule covers all of them.
- **Exclude local matches entirely, instead of counting only `total_matches`.** Win rate is `wins / total_matches`, so counting only the total would lower it unfairly.
- **Rebuild `user_stats`, but leave `profiles.rating` alone.** Local matches never changed ratings, so recalculating them adds risk for no benefit.

## Risks / Trade-offs

- [Players see their wins go down] → mention it in the release notes.
- [Matches finish while the rebuild runs] → take a lock on `matches` and `user_stats` that blocks writes for the length of the transaction.

## Migration Plan

Test on a local database, take a copy of `user_stats`, apply, then compare totals. To roll back, restore the copy and the earlier function.
