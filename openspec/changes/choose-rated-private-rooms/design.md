# Design

## Context

See proposal.md - Why. The host's client calls `start_online_match`, which does not know whether the room was private. Private rooms have no row in `rooms`; they exist only in the relay messages.

## Goals / Non-Goals

**Goals:** one stored value that decides whether a match is rated.

**Non-Goals:** verifying private rooms on the server.

## Decisions

- **`is_rated boolean NOT NULL DEFAULT true`** on `active_matches` and `matches`. The default keeps today's behaviour for older clients and existing matches.
- **Replace `start_online_match`, do not overload it.** Add `p_is_rated boolean DEFAULT true` after the parameters from `honor-match-time-controls`, drop the old signature in the same migration and grant the new one again.
- **Casual by default.** The web app already tells players that private rooms do not affect ratings, so this keeps that promise.
- **Optional `rated` field** in `room_state`, `game_started` and `match_started`. The lobby needs it in `room_state`, before the match starts.

## Risks / Trade-offs

- [A modified host could show "casual" and start a rated match] → the joining client compares the value stored for the match with the one shown in the lobby, and warns the player if they differ.
- [A private room hosted by an older version says "not rated" but is rated] → this is today's bug, and it ends when the host updates.

## Migration Plan

Apply the migration before releasing the clients. To roll back, restore the earlier functions and leave the columns in place.
