-- Migration: delete_account
-- A player can delete their own account and personal data for good
-- (required by Google Play). Guests may call it too.

CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id uuid := auth.uid();
BEGIN
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;
  -- Deleting now would take the opponent's running match with it. A match left
  -- behind for a day no longer counts, so it cannot block the deletion forever.
  IF EXISTS (
    SELECT 1 FROM public.active_matches
    WHERE v_id IN (player_x_id, player_o_id) AND started_at > now() - interval '24 hours'
  ) THEN
    RAISE EXCEPTION 'active_match' USING ERRCODE = 'AM001';
  END IF;

  -- Matches nobody else has an account in go; the rest stay in the opponent's
  -- history without this player's name (the foreign keys clear the id).
  DELETE FROM public.matches m
  WHERE v_id IN (m.player_x_id, m.player_o_id)
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id IN (m.player_x_id, m.player_o_id) AND p.id <> v_id AND NOT p.is_guest
    );
  UPDATE public.matches SET player_x_name = 'Deleted player' WHERE player_x_id = v_id;
  UPDATE public.matches SET player_o_name = 'Deleted player' WHERE player_o_id = v_id;

  DELETE FROM public.username_login_failures
  WHERE username_key = (SELECT lower(username) FROM public.profiles WHERE id = v_id);

  -- These reference ai_models without a cascade, so they go before it.
  DELETE FROM public.tournament_participants WHERE user_id = v_id;
  DELETE FROM public.tournament_standings WHERE creator_user_id = v_id;

  -- Profile, stats, friendships, achievements, models, rooms and tournaments cascade.
  DELETE FROM auth.users WHERE id = v_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;
