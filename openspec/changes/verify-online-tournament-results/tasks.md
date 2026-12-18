# Tasks

- [ ] 1. Types: extend reported game payload and bus messages with `seed`, `budgetVersion`, `movesHash`, `verificationStatus` (`packages/types`).
- [ ] 2. Pure `hashMoves(moves)` in `packages/game-core` with test vectors shared with Rust.
- [ ] 3. Supabase migration: `verification_status`, `verifier_hash`; RPC `submit_game_verification` (`SECURITY DEFINER`, only the O owner, or a substitute verifier from task 6, may call). Test on a branch DB.
- [ ] 4. `onlineMatchRunner`: after a game reported by the opponent, replay and submit hash. Unit tests incl. a tampered report.
- [ ] 5. Standings: count `verified` games, and `unverified` ones once the timeout ends, with a badge; host console shows disputed games with a "re-run" action.
- [ ] 6. Substitute verification: let the host, or another participant when the host reported the game, verify once the opponent is absent past the timeout. Decide absence from server timestamps. SQL tests: early attempt rejected, host verifies, self-verification rejected, nobody available counts as `unverified`.
- [ ] 7. `pnpm tsc --noEmit` (all apps), `cargo test`.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
