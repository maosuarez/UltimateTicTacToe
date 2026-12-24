## Why
A full review (docs/auditoria-2026-12-24.md) found that a modified client could change its own rating, win any match at once by claiming abandonment, drag other accounts into rated matches, break the forced-board rule and edit or delete the rooms of others. It also found vulnerable dependencies, dead code and code copied between the apps.

## What Changes
- Database: least privilege per table and column, rooms owned by their host, usernames and biographies validated, one friendship per pair.
- Online matches: the server checks the forced board, the clock and the match id, takes the names from the accounts, and grants an abandonment only when the rival is really absent. A match in which one player never moved leaves no trace.
- Clients: a presence beat and a claim that is retried, shared in `game-core`. A resignation is accepted only from the player who loses by it.
- Web: security headers. Desktop: the victory sound, which was never played.
- Dependencies updated, SQL tests and clippy in CI, dead code removed, desktop App and both Settings pages split.

## Impact
- `supabase/migrations/20261224220233_server_hardening.sql`, compatible with the released clients. It must be applied before releasing the new ones; until then the presence beat fails silently and nothing else changes.
- `packages/game-core`, the online hooks of the three apps, `apps/web/next.config.ts`, CI.
