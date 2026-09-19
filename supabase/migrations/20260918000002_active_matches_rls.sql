-- Migration: active_matches_rls
-- Only the two participants of an active match may ever read it, and there is
-- no INSERT/UPDATE/DELETE policy for the authenticated role at all: every
-- write happens through the SECURITY DEFINER RPCs in
-- 20260918000003_active_match_rpcs.sql, which re-validate participation and
-- turn ownership themselves before touching a row. This is the enforcement
-- mechanism behind "the client can only ask; it never decides the outcome."

ALTER TABLE public.active_matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "active_matches_select_participant"
  ON public.active_matches FOR SELECT
  USING (auth.uid() = player_x_id OR auth.uid() = player_o_id);

ALTER TABLE public.active_match_moves ENABLE ROW LEVEL SECURITY;

CREATE POLICY "active_match_moves_select_participant"
  ON public.active_match_moves FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.active_matches m
    WHERE m.id = active_match_moves.match_id
      AND (auth.uid() = m.player_x_id OR auth.uid() = m.player_o_id)
  ));
