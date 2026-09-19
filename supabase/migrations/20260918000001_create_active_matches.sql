-- Migration: create_active_matches
-- Live, server-authoritative state for an in-progress online match. A row here
-- always means "in progress" — the RPCs in 20260918000003_active_match_rpcs.sql
-- delete it and copy the final result into public.matches/public.match_moves
-- (the existing completed-match archive) the moment a match ends, so this
-- table never needs a status column and public.matches keeps its existing
-- NOT NULL "completed match" contract untouched.

CREATE TABLE public.active_matches (
  id                    uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  player_x_id           uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  player_o_id           uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  player_x_name         text        NOT NULL,
  player_o_name         text        NOT NULL,
  current_turn          text        NOT NULL DEFAULT 'x' CHECK (current_turn IN ('x', 'o')),
  time_remaining_x      integer     NOT NULL CHECK (time_remaining_x >= 0),
  time_remaining_o      integer     NOT NULL CHECK (time_remaining_o >= 0),
  last_turn_started_at  timestamptz NOT NULL DEFAULT now(),
  move_count            integer     NOT NULL DEFAULT 0,
  started_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT active_matches_players_distinct CHECK (player_x_id <> player_o_id)
);

-- Both lookups below are for get_active_match's
-- "WHERE player_x_id = uid OR player_o_id = uid" — one row per player max in
-- practice (a player can only have one in-progress match), but no UNIQUE
-- constraint is added here since the RPCs enforce that invariant.
CREATE INDEX idx_active_matches_player_x ON public.active_matches (player_x_id);
CREATE INDEX idx_active_matches_player_o ON public.active_matches (player_o_id);

-- Move ledger for the live match, keyed by the project's flat 0-8 sb/cell
-- indexing (see AGENTS.md game-agent rules) — distinct from public.match_moves,
-- which stores the same history as macro_row/macro_col/micro_row/micro_col
-- once a match is archived (see submit_online_move's completion branch).
CREATE TABLE public.active_match_moves (
  id           bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  match_id     uuid        NOT NULL REFERENCES public.active_matches(id) ON DELETE CASCADE,
  move_number  integer     NOT NULL,
  player       text        NOT NULL CHECK (player IN ('x', 'o')),
  sb           integer     NOT NULL CHECK (sb BETWEEN 0 AND 8),
  cell         integer     NOT NULL CHECK (cell BETWEEN 0 AND 8),
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (match_id, move_number)
);

CREATE INDEX idx_active_match_moves_match_id ON public.active_match_moves (match_id, move_number);
