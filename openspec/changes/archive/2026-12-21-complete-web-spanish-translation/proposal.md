# Proposal

> Priority: **P2**. Source: web app review 2026-12-18. Order: 13 of 13 (web review set). Depends on: all other web review changes, so that their new texts are included.

## Why

With Spanish selected, much of the web app is still in English: Play, Friends, History, Replay detail, Account, password reset, email confirmation, most of Settings, the login form, the result modal, the desktop banner and the blocked-match dialog. These files do not use `useTranslation`, or use it only in part. Dates and numbers also ignore the selected language, and errors from Supabase are shown as received.

## What Changes

- Translate every visible text, including tooltips, accessible names, loading and error messages.
- Show known service errors as translated messages, with a generic message for the rest.
- Format dates, times and numbers in the selected language.
- On the first visit, use the browser's language if it is supported; a saved choice always wins.
- Add a check that fails on new untranslated interface text.

## Non-goals

- Languages other than English and Spanish.
- Translating user content, or the desktop and mobile apps.

## Acceptance Criteria

- With Spanish selected, no English interface text remains on any route, dialog or error state.
- `en.json` and `es.json` have the same keys.
- Adding a hardcoded text to a component makes the check fail.
- No hydration warning appears with either language.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/web`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `web-distribution`: adds complete translation and language detection.

## Impact

- Most files in `apps/web/src/app` and `apps/web/src/components`
- `apps/web/src/locales/`, `src/services/i18n.ts`, `src/stores/settingsStore.ts`
