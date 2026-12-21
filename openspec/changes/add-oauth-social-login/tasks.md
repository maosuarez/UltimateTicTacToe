# Tasks

## 1. Supabase configuration and provisioning

- [x] 1.1 Add `[auth.external.google]`, `[auth.external.github]` (secrets via `env(...)`), `enable_manual_linking = true` and the redirect URLs (`tricki://auth/callback`, mobile scheme, web `/auth/callback` local+prod) to `supabase/config.toml`; verify `supabase start` boots and `grep` finds no literal secrets.
- [x] 1.2 Write migration redefining `handle_new_user` (provider username priority, sanitization/truncation, `avatar_url`, suffix retry kept); verify with SQL tests inserting `auth.users` rows for: GitHub metadata, Google metadata, colliding handle, invalid characters, NULL email, anonymous.
- [ ] 1.3 Document manual setup (Google Cloud Console / GitHub OAuth App, provider callback `https://<project>.supabase.co/auth/v1/callback`, env vars) in `docs/` and verify steps are complete by following them on a local stack.
  - Partly done: a local stack booted with the documented env vars and redirect URLs and ran the GitHub flow through a mock provider. Remaining: create the real Google and GitHub OAuth Apps by following the doc.

## 2. Types and shared service contract

- [x] 2.1 Add `OAuthProvider = 'google' | 'github'` and auth result types in each app's `types/`; verify `pnpm tsc --noEmit`.
- [x] 2.2 Add `signInWithOAuth`, `exchangeCodeForSession`, `linkIdentity` to the web `supabase.service.ts` with `SupabaseError` mapping; verify unit tests (mocked client) cover success, provider error and invalid code.

## 3. Web client

- [x] 3.1 Add `/auth/callback` route and provider buttons to the web login; verify the flow end-to-end against local Supabase and that `AuthGuard` admits the session.
- [x] 3.2 Add `userStore` actions/hook for OAuth sign-in with loading and error state; verify store tests for cancel/failure leaving the user unauthenticated.

## 4. Desktop client (Tauri)

- [ ] 4.1 Add `tauri-plugin-deep-link` (+ single-instance), register scheme `tricki`, update capabilities; verify `cargo check` and that `tricki://auth/callback?code=x` reaches the running window.
  - Partly done: `cargo check` passes. Remaining: a debug build to confirm that `tricki://auth/callback?code=x` reaches the running window. This session has no Xvfb or other headless display, so it cannot be isolated from the owner's desktop.
- [x] 4.2 Add OAuth methods to desktop `supabase.service.ts` (open system browser via opener, handle deep link, exchange code); verify unit tests with mocked client.
- [ ] 4.3 Add provider buttons to `LoginPage` and store wiring; verify component test and manual sign-in on Linux dev build.
  - Partly done: `LoginPage.oauth.test.tsx` renders the real buttons (sign-in, cancelled error, pending). Remaining: a manual sign-in on a Linux dev build.

## 5. Mobile client (Expo)

- [x] 5.1 Add `expo-web-browser`/`expo-auth-session` via `pnpm`, configure scheme in `app.json`; verify install and `pnpm tsc --noEmit`.
- [x] 5.2 Add OAuth methods to mobile `supabase.service.ts` using `openAuthSessionAsync` + code exchange; verify jest tests for success, cancel and invalid callback.
- [ ] 5.3 Add provider buttons to `LoginScreen` and store wiring; verify jest screen test and manual sign-in on a dev build.
  - Partly done: `LoginScreen.oauth.test.tsx` covers the screen. Remaining: manual sign-in on a dev build or device.

## 6. Guest upgrade and integration checks

- [ ] 6.1 Add "Vincular cuenta" actions for anonymous users calling `linkIdentity` on web/desktop/mobile account screens; verify the user id and matches are preserved and the already-linked error is shown.
  - Partly done: web verified end to end against local Supabase with a mock GitHub (same user id, match kept, no longer anonymous, already-linked error with the guest session intact). Desktop has the button and tests but the deep link was not run. Mobile guests are local only (no Supabase session), so linking is impossible there.
- [x] 6.2 Add i18n strings (es/en) for buttons and errors across clients; verify no missing-key warnings.
- [ ] 6.3 Run `pnpm tsc --noEmit`, `cargo check`, all test suites, and the manual matrix (Google/GitHub × web/desktop/mobile, cancel, email-linking); record results.
  - Partly done: tsc, cargo check and the three test suites pass; web GitHub matrix (new user, collision, cancel, email linking) done against a mock. Remaining: Google, desktop and mobile manual rows, and real provider sign-in.

## Workflow follow-up

- Sync delta specs (`/opsx-sync`) and archive the change after validation.
