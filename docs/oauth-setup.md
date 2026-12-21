# OAuth social login setup (Google, GitHub)

Change: `openspec/changes/archive/2026-12-21-add-oauth-social-login`. Provider secrets never live in
the repo or in client bundles: `supabase/config.toml` only references them via
`env(...)`, and the hosted project stores them in the Supabase Dashboard.

## 1. Provider-side callback URL

Both providers redirect to Supabase Auth, never to the apps directly:

| Stack  | Callback to register at the provider                 |
|--------|------------------------------------------------------|
| Hosted | `https://<project-ref>.supabase.co/auth/v1/callback` |
| Local  | `http://127.0.0.1:54321/auth/v1/callback`            |

## 2. Google (Google Cloud Console)

1. APIs & Services → OAuth consent screen: type *External*, app name
   "Ultimate Tic Tac Toe", scopes `openid`, `email`, `profile`.
2. Credentials → Create credentials → OAuth client ID → *Web application*.
3. Authorized redirect URIs: the callback(s) from section 1.
4. Copy the client ID and client secret.

## 3. GitHub (Settings → Developer settings → OAuth Apps → New OAuth App)

1. Homepage URL: the web app URL (local: `http://127.0.0.1:3000`).
2. Authorization callback URL: the callback from section 1 (GitHub allows one
   per app; create a separate OAuth App for local and hosted).
3. Generate a client secret and copy client ID + secret.

GitHub users may hide their email; the profile trigger then uses `user_name`.

## 4. Local stack

Export the credentials before `supabase start` (e.g. in an untracked
`supabase/.env`, already covered by `.gitignore` patterns for `.env`):

```bash
SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=...
SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=...
SUPABASE_AUTH_EXTERNAL_GITHUB_CLIENT_ID=...
SUPABASE_AUTH_EXTERNAL_GITHUB_SECRET=...
```

`config.toml` already enables both providers, `enable_manual_linking = true`
(guest → provider upgrade) and the allowed redirect URLs:

- `http://127.0.0.1:3000/auth/callback`, `http://localhost:3000/auth/callback` (web)
- `tricki://auth/callback` (desktop deep link and mobile app scheme)
- `exp://**` (Expo Go during development)

Apply the migration `20261128000001_oauth_profile_provisioning.sql`
(`supabase db reset` or `supabase migration up`).

## 5. Hosted project (Dashboard)

1. Authentication → Sign In / Providers → Google and GitHub: enable, paste
   client ID + secret.
2. Authentication → URL Configuration → Redirect URLs: add
   `https://<web-domain>/auth/callback` and `tricki://auth/callback`.
3. Keep "Allow manual linking" enabled (Authentication → Sign In / Providers).
4. Push the migration (`supabase db push`).

## 6. Identity linking

Supabase links an OAuth identity to an existing account automatically only
when the provider reports the email as verified. Google and GitHub only
return verified primary emails, so an email account and a social sign-in with
the same address resolve to the same user id. Do not add providers that
return unverified emails without revisiting this.

The rule only holds with email confirmations on (`[auth.email] enable_confirmations = true`, the hosted
default): with them off, Supabase treats every provider email as verified and an unverified one links to the
existing account. The local `config.toml` has them off, so do not use the local stack to test that case unless you turn them on.

## 7. Smoke test

For each client (web, desktop, mobile) × provider: sign in as a new user
(profile + `user_stats` row created, provider avatar shown), cancel at the
provider (login screen stays usable), and from a guest session use
"Vincular cuenta" (same `auth.uid()`, matches preserved).
