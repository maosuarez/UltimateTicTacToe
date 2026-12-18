# Proposal

> Priority: **P0**. Source: design review of the three apps 2026-12-18. Order: 4 of 20 (design review set). Depends on: none. Edits the same files as: the other desktop changes in this set that edit `App.tsx`; do not run them in parallel.

## Why

In the light theme, the Resign, Quick Settings and Sign Out windows on desktop are almost unreadable: dark text on a dark blur. Their background is `var(--bg-2)`, which is not defined anywhere (`App.tsx:146, 278, 375, 957`), so it is transparent. `--fg` and `--fg-muted`, used in ten more places on desktop and one on web, do not exist either.

## What Changes

- Use the existing surface and text tokens in all of these places.
- Add a test that fails when the code uses a CSS variable that is not defined.

## Non-goals

- Redesigning the dialogs.

## Acceptance Criteria

- The three dialogs have a solid background and readable text in both themes.
- No undefined CSS variable remains in web or desktop.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/desktop`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `ui-design-system`: only defined tokens, opaque dialogs.

## Impact

- `apps/desktop/src/App.tsx`, `AchievementsPage.tsx`, `SettingsPage.tsx`, `DeveloperAgentsPage/index.tsx`
- `apps/web/src/app/settings/page.tsx`
