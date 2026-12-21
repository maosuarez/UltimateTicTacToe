# Design

## Context

See proposal.md - Why. `_finish_active_match` inserts the match with zero changes, the BEFORE trigger `handle_match_rating_defaults` fills them in, and the AFTER trigger applies them through `_apply_match_to_player`.

## Goals / Non-Goals

**Goals:** correct Elo numbers, calculated in one place.

**Non-Goals:** a configurable rating system.

## Decisions

- **K = 32 for everyone.** With few players and few matches, ratings need to move quickly. Equal K values also keep the total number of points constant. A higher K for new players was the alternative; it adds points to the system, so add it only if new players take too long to settle. This value is an assumption that the project owner can change.
- **Calculate in the BEFORE trigger.** Both stored changes and the profile update then come from the same numbers. Lock both profile rows there, always in order of id, so that two matches ending at once cannot deadlock or use old ratings.
- **Round once.** Calculate Player X's change, round it, and give Player O the opposite. Only then apply the floor of 100 to each player, and store the change after the floor.
- **Ignore supplied changes.** Today a non-zero value on the row wins over the default. Remove that rule.

## Risks / Trade-offs

- [The floor gives out a few points] → it only happens close to 100, which is acceptable.
- [`exclude-hotseat-matches-from-stats` edits `handle_match_completed`] → apply that change first, and start from the newest definition.

## Migration Plan

The migration works with released clients, because they never calculate ratings. To roll back, restore the earlier functions; matches already played keep their stored changes.
