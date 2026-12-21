# Proposal

> Priority: **P2**. Source: design review of the three apps 2026-12-18. Order: 13 of 20 (design review set). Depends on: all other desktop changes in this set.

## Why

The desktop app mixes languages. With Spanish selected, Home, Create, Friends and other screens stay in English; about a third of the components use translations. With English selected, every friend says "Sin conexión", because `supabase.service.ts` contains the Spanish text, and games against the AI are stored as "(Difícil)" by `useSaveCompletedMatch.ts`, so the text also appears in other apps.

## What Changes

- Translate every visible text on desktop, including dialogs, errors, dates and numbers.
- Return codes from services and translate them on screen.
- Store AI opponents by a language-neutral name, and translate the difficulty when showing it, including in matches already stored.

## Non-goals

- Languages other than English and Spanish.

## Acceptance Criteria

- In Spanish no English sentence is visible on any screen, and the reverse.
- A stored AI game shows its difficulty in the viewer's language.
- A test fails when a text exists in only one language.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/desktop`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `desktop-native`: complete translation.

## Impact

- All pages and components in `apps/desktop/src`, `src/locales`
- `supabase.service.ts` and `useSaveCompletedMatch.ts`
