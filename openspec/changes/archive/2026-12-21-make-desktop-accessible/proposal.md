# Proposal

> Priority: **P1**. Source: design review of the three apps 2026-12-18. Order: 12 of 20 (design review set). Depends on: `make-web-accessible` (shared colors and patterns), `fix-theme-and-control-states`. Edits the same files as: `polish-desktop-details`, `complete-desktop-spanish-translation`; do not run them in parallel.

## Why

Parts of the desktop app cannot be used with a keyboard. On Create, Tab reaches only four buttons, not the mode and time cards. Settings sections, switches and color choices are plain `div` elements. Small grey text has a contrast of 3.27 to 3.99:1 and white on the blue button 3.67:1, below the 4.5:1 target.

## What Changes

- Make option cards, switches, tabs, color choices and board cells real controls with a name, state and visible focus.
- Bring text and button contrast to at least 4.5:1 in both themes.

## Non-goals

- The AI Builder canvas, which needs its own design.

## Acceptance Criteria

- Creating, playing and finishing a local game works with the keyboard alone.
- All Settings can be changed with the keyboard.
- An automated WCAG AA check reports no violations on the included screens in both themes.
- `pnpm exec tsc --noEmit` and `pnpm test` pass in `apps/desktop`.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `desktop-native`: keyboard use and contrast.

## Impact

- `CreatePage`, `SettingsPage`, `GamePage`, `SubBoard`, the dialogs and the global styles in `apps/desktop/src`
