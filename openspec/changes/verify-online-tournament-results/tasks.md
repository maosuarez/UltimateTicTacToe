# Tasks

- [x] 1. Types: extend reported game payload and bus messages with `seed`, `budgetVersion`, `movesHash`, `verificationStatus` (`packages/types`).
- [x] 2. Pure `hashMoves(moves)` in `packages/game-core` with test vectors shared with Rust.
- [x] 3. Supabase migration: `verification_status`, `verifier_hash`; RPC `submit_game_verification` (`SECURITY DEFINER`, only the O owner, or a substitute verifier from task 6, may call). Test on a branch DB.
  - Tested with `supabase/tests/tournament_verification.test.sql` in a scratch Postgres 16; not applied to the real project.
- [x] 4. `onlineMatchRunner`: after a game reported by the opponent, replay and submit hash. Unit tests incl. a tampered report.
- [x] 5. Standings: count `verified` games, and `unverified` ones once the timeout ends, with a badge; host console shows disputed games with a "re-run" action.
- [x] 6. Substitute verification: let the host, or another participant when the host reported the game, verify once the opponent is absent past the timeout. Decide absence from server timestamps. SQL tests: early attempt rejected, host verifies, self-verification rejected, nobody available counts as `unverified`.
- [x] 7. `pnpm tsc --noEmit` (all apps), `cargo test`.
- [ ] 8. Manual check: a tournament between two real devices, with one of them closed past the absence timeout.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
