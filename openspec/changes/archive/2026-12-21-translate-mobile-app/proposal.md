# Proposal

> Priority: **P2**. Source: design review of the three apps 2026-12-18. Order: 19 of 20 (design review set). Depends on: all other mobile changes in this set.

## Why

The language switch in the mobile app does nothing. Choosing Español is saved, but every screen stays in English, because no component uses translations. Friends shows the opposite problem: "Sin conexión" comes from the service in Spanish.

## What Changes

- Translate every mobile screen into English and Spanish, and apply the choice at once and after a restart.
- Use the phone's language on first launch when it is one of the two.
- Return codes from services and translate them on screen.

## Non-goals

- Other languages.

## Acceptance Criteria

- Choosing Español changes every visible text without a restart.
- A test fails when a text exists in only one language.
- `pnpm typecheck` and `pnpm test` pass in `apps/mobile`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `mobile-native`: a working language choice.

## Impact

- All screens and components in `apps/mobile/src`, new language files
- New dependencies: `i18next` and `react-i18next`, in the versions used by web
