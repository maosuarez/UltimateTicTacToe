-- Migration: ai_models_community_read
-- Community model discovery (openspec/changes/online-tournament-system,
-- task 1.3, design.md Decision 1). A model registered in ai_models is a
-- published entry: every authenticated user may read it (name, author, hash
-- and IR) so the "Community Agents" tab can list it and opponents in an online
-- tournament can download it to play their pairings locally.
--
-- Writes are unchanged: register_ai_model() remains the only way to create a
-- row (20260921000001 grants SELECT only). "ai_models_select_own" stays; it is
-- now subsumed for authenticated callers but documents the original intent.

CREATE POLICY "ai_models_select_community"
  ON public.ai_models FOR SELECT
  TO authenticated
  USING (true);
