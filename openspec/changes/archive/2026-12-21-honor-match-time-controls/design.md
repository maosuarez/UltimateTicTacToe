# Design

## Context

See proposal.md - Why. The online clock lives in `active_matches` as integer seconds and is changed only by `submit_online_move`. Clients of different versions meet in the same room.

## Goals / Non-Goals

**Goals:** one definition of a time control, shared by all apps and the server.

**Non-Goals:** clocks with better than one second precision.

## Decisions

- **Columns on `active_matches`:** `increment_seconds integer NOT NULL DEFAULT 0` with a 0 to 60 check, `base_seconds integer`, and `is_unlimited boolean NOT NULL DEFAULT false`. A flag is clearer than another magic number. The server treats a start of 9999 seconds from an old client as unlimited.
- **Replace `start_online_match`, do not overload it.** Add the new parameters with defaults and drop the old signature in the same migration. Two overloads would make calls by named parameters ambiguous. Grant the new signature again.
- **Add the increment in `submit_online_move`,** after the expiry check and only when the move is stored. A player who has run out of time cannot be saved by the increment.
- **Optional message fields.** `game_started` and `match_started` gain optional `incrementSeconds` and `unlimited`. A missing field means zero or false.
- **Rooms** gain nullable `base_seconds` and `increment_seconds` so that the list can show custom values. Old rows use the existing label.

## Risks / Trade-offs

- [A new client and an old client disagree on the displayed time] → in authoritative matches `clock_sync` carries the server values, so both converge after each move. In matches without a server row, the host only uses an increment if the joiner announced support when joining.
- [The same functions are changed elsewhere] → always start from the newest migration that defines them.

## Migration Plan

Apply the migration before releasing the clients; it works with old clients. Ask the project owner before applying it to the hosted database. To roll back, restore the earlier functions and leave the columns in place.
