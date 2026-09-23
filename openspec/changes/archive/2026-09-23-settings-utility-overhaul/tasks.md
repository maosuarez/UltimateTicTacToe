## 1. UI Density System

- [x] 1.1 Define density CSS variables and rules for `[data-density="compact"]`, `[data-density="comfortable"]`, and `[data-density="spacious"]` in `packages/ui/src/tokens.css` and `globals.css`; verify layout spacing contracts.
- [x] 1.2 Wire `data-density` attribute synchronization in `apps/desktop/src/App.tsx` and `apps/web/src/app/layout.tsx`; verify DOM attribute updates when selecting density in Settings.

## 2. Dynamic Primary Accent Theming (Player X Color)

- [x] 2.1 Implement dynamic theme CSS variables (`--primary`, `--primary-hi`, `--primary-dim`, aliasing `--blue`, `--blue-hi`, `--blue-dim`) driven by `colorX` in desktop `App.tsx` and web layout; verify primary buttons and active indicators reflect `colorX`.
- [x] 2.2 Verify that all buttons (`.btn.primary`), active sidebar navigation elements, input focus rings, and chip highlights update immediately upon selecting a new X color.

## 3. Accessibility & Motion Reduction

- [x] 3.1 Synchronize `data-reduce-motion` attribute on the root element in desktop and web, and establish global CSS rules that disable continuous keyframe animations, hover jumps, and pulses when `reduceMotion` is true; verify in browser DOM.
- [x] 3.2 Refactor the empty friends list animation class in desktop `App.tsx` so the mosquito icon stops flying when `reduceMotion` is enabled; verify static render.

## 4. Audio Status & Documentation Prompts

- [x] 4.1 Update Settings > Audio across desktop and web with a clear informational badge and subtitle explaining the procedural / in-development state.
- [x] 4.2 Create audio prompt specification guides in `docs/audio-prompts/` (`ambient-music.md`, `gameplay-sfx.md`, `outcomes-sfx.md`) with explicit prompt directives, mood, duration, and delivery targets.

## 5. Desktop Auto-Updater Confirmation & Verification

- [x] 5.1 Validate and document desktop auto-update operation with `@tauri-apps/plugin-updater`, confirming signed raw binary updates function seamlessly in tandem with web `.zip` downloads.
- [x] 5.2 Run verification checks (`pnpm tsc --noEmit` and `pnpm --filter web test`); verify 100% clean compilation and test success.
