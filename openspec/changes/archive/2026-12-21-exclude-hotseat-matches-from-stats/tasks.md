# Tasks

## 1. Migration

- [x] 1.1 Write a migration that replaces `handle_match_completed` (start from its latest definition, keeping `SECURITY DEFINER`, `search_path` and the revoked grants) so that it returns early for `mode = 'local'`; verify on a local database.
- [x] 1.2 In the same migration, recalculate `user_stats` from non-local matches in order of `ended_at`, without touching `profiles.rating`; verify by comparing against a fresh aggregation and by running it twice.

## 2. Tests

- [x] 2.1 Add SQL tests for local, online and AI inserts in `supabase/tests/`; verify they pass against a local Supabase.

## 3. Release

- [x] 3.1 Ask the project owner before applying the migration to the hosted database; record the before and after totals for a few accounts as verification.
  - Approved by the owner (no backup needed) and applied on 2026-12-21. The hosted database had 4 accounts and 1 online match: totals were 1 win, 1 loss and two empty accounts, the same before and after.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
