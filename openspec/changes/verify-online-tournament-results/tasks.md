# Tasks

- [ ] 1. Types: extend reported game payload and bus messages with `seed`, `budgetVersion`, `movesHash`, `verificationStatus` (`packages/types`).
- [ ] 2. Pure `hashMoves(moves)` in `packages/game-core` with test vectors shared with Rust.
- [ ] 3. Supabase migration: `verification_status`, `verifier_hash`; RPC `submit_game_verification` (`SECURITY DEFINER`, only the O owner may call). Test on a branch DB.
- [ ] 4. `onlineMatchRunner`: after a game reported by the opponent, replay and submit hash. Unit tests incl. a tampered report.
- [ ] 5. Standings: count only `verified` and `forfeited` games, with a badge for forfeits; host console shows disputed games with a "re-run" action.
- [ ] 6. Forfeit by absence: decide it in the database from server timestamps and the tournament's absence timeout, never from a client's claim; count verifications as activity. SQL tests: opponent absent, returns in time, both absent, early claim rejected.
- [ ] 7. `pnpm tsc --noEmit` (all apps), `cargo test`.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
