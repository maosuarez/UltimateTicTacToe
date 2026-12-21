# Design

## Decisions

1. **The seed is derived, not chosen.** `seed` = first 52 bits of SHA-256 of `tournament:x:o:gameIndex`. If the reporter could pick it, it could search for a seed its agent wins with. The server recomputes it and rejects any other.
2. **The hash covers the winner too**, so a false winner on top of honest moves does not match. TS, SQL and a Rust test share `test-vectors/move-hash.json`. The server recomputes the hash from the submitted moves and never trusts a client's hash.
3. **A verification sends the replayed game, not only its hash.** When a third replay settles a dispute against the reporter, the server needs the real moves and winner to replace the false ones.
4. **Two matching results settle a game.** Opponent = reporter: `verified`. Different: `disputed`, until a third account's replay matches one of the two. The host does that on demand; when the host is a party to the dispute, another entrant's device does it on its own.
5. **What counts is derived, never accumulated.** Totals and champion are recomputed from the rows on each change, also after completion, so a late verification can correct a result.
6. **Nothing runs on the server when a timeout ends.** A connected participant's device wakes up then and verifies or calls `settle_online_tournament`.
7. **A disputed game holds the end of the tournament for one absence timeout**, then the tournament closes without it. Otherwise one participant could block it forever. This is an addition to the spec.
8. **A device disputes only with a reliable replay**: no move at the time limit, and two identical replays that contradict the report.
9. The per-move cap rises from 2 s to the engine's own 5 s, to leave fewer games `unverifiable`.

## Known limits

- **A reporter can claim `timedOut`.** The spec counts `unverifiable` games, so a modified client can avoid verification by marking its games that way. They are shown as such, but they do count. Closing this needs a product decision (e.g. let the host discard them).
- Two colluding accounts can verify each other's false games.

## Rollout

Apply `20261218000001` and then `20261218000002` before releasing the desktop app. From then on, older desktop versions get `INVALID_REPORT` when reporting, on purpose: otherwise omitting the new fields would skip verification.
