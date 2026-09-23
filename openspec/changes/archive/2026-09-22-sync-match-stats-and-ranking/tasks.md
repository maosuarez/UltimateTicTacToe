## 1. Supabase Database Migration (Triggers, Security Policies & Functions)

- [x] 1.1 Create migration `supabase/migrations/20260923044217_sync_match_stats_and_username.sql` with `handle_match_completed()` trigger function and `trg_on_match_completed` on `public.matches` to update `public.user_stats` and `public.profiles.rating`. Enforce that `mode = 'local'` yields 0 rating change, and harden `matches_insert_authenticated` RLS to require `auth.uid() = player_x_id OR auth.uid() = player_o_id`. Verify SQL syntax.
- [x] 1.2 Update `handle_new_user()` in the migration to read `raw_user_meta_data->>'username'` so user-chosen usernames are applied on sign-up, with unique collision fallbacks. Verify trigger logic.
- [x] 1.3 Add `get_email_for_credentials(p_username text, p_password text)` RPC to the migration using `extensions.crypt` to prevent email enumeration and securely resolve email upon valid credential verification. Verify query behavior.
- [x] 1.4 Add an idempotent historical backfill script within the migration to recalculate `user_stats` and `profiles.rating` from all existing rows in `public.matches`, ensuring local matches do not inflate ratings. Verify that historical matches are accurately aggregated.

## 2. Desktop & Web Service Layer

- [x] 2.1 Update `apps/desktop/src/services/supabase.service.ts` and `apps/web/src/services/supabase.service.ts` to call `get_email_for_credentials` for username login in `signIn`, allow `username` in `updateProfile`, and implement `rowToStatsOrDefault` in desktop `getGlobalRanking`. Verify functions handle mock payloads without throwing.
- [x] 2.2 Create unit tests in `apps/desktop/src/services/__tests__/supabase.stats.test.ts` testing `getGlobalRanking` against array joins, single object joins, and null statistics. Verify tests pass with `pnpm --filter @ultimate-tricki/desktop test`.

## 3. Account Settings & Sign-in UI (Desktop & Web)

- [x] 3.1 Update `SettingsAccount` in `apps/desktop/src/pages/SettingsPage.tsx` and `apps/web/src/app/settings/page.tsx` to display the username and provide an inline editor with uniqueness validation and store updates. Verify editing works on both views.
- [x] 3.2 Update `apps/desktop/src/pages/LoginPage.tsx` and `apps/web/src/app/account/page.tsx` to support signing in with username or email, and validate username uniqueness during registration. Verify sign-in and sign-up form behaviors.

## 4. Client Post-Match Reactivity & Dashboard Display

- [x] 4.1 Update `apps/desktop/src/hooks/useSaveCompletedMatch.ts` and `apps/web/src/app/play/page.tsx` to invalidate and re-fetch `fetchProfile`, `fetchRecentMatches`, and `fetchGlobalRanking` upon match save. Verify store methods are invoked upon match completion.
- [x] 4.2 Refine `apps/desktop/src/pages/HomePage.tsx` and `apps/web/src/app/page.tsx` to display player rating, win totals, win rate, and last match relative time with reliable fallbacks when statistics are loaded. Verify UI renders values correctly.

## 5. Verification & Parity

- [x] 5.1 Run project typechecks with `pnpm -r typecheck` and run tests across desktop and web packages. Verify zero errors.
- [x] 5.2 Validate that local hot-seat games preserve rating without incrementing ELO, that match insert RLS rejects non-participants, and that unauthenticated email lookup fails.
