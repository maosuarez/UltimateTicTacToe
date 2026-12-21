# Proposal

> Priority: **P1**. Source: web app review 2026-12-18. Order: 4 of 13 (web review set). Depends on: none. Edits the same files as: `add-web-phone-layout` (`AuthGuard`); do not run them in parallel.

## Why

`/reset-password` and `/confirmed` already contain a message for an invalid or expired link, but nobody can see it. `AuthGuard` renders the login form for every route without a session except `/auth/callback`, and an expired link produces no session. The user lands on the login form with no explanation.

## What Changes

- Let `/reset-password` and `/confirmed` render without a session and without the sidebar, like `/auth/callback`.
- From the expired reset state, let the user request a new link by entering their email.
- From the expired confirmation state, let the user resend the confirmation email.
- Show the same neutral answer whether or not the email exists.

## Non-goals

- Changing email templates or the Supabase Auth configuration.
- Changing the OAuth callback.

## Acceptance Criteria

- Opening `/reset-password` without a session shows the expired-link message and the new-link form, not the login form.
- The same holds for `/confirmed` with its resend action.
- A valid link still allows setting a new password.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/web`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `web-distribution`: adds recovery from expired links.

## Impact

- `apps/web/src/components/layout/AuthGuard.tsx`
- `apps/web/src/app/reset-password/page.tsx`, `confirmed/page.tsx` (extract their duplicated `Card`)
- `apps/web/src/services/supabase.service.ts` (resend confirmation)
