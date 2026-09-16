## Why

The app currently ships only as a Tauri desktop binary. To reach more players we want the same game (rules, PvP, multiplayer) available as a Next.js web app on Vercel and a React Native mobile app, without duplicating game logic across three codebases and without dragging the native AI engine (Rust MCTS/Minimax + Python sandbox) into environments that can't run it.

## What Changes

- Convert the repository into a **pnpm workspaces monorepo**: `apps/desktop` (current Tauri v2 app, relocated as-is), `apps/web` (new Next.js app), `apps/mobile` (new React Native app).
- Extract pure, environment-agnostic game logic and shared types out of `src/utils/boardUtils.ts` and `src/types/` into `packages/game-core` and `packages/types`, consumed by all three apps. **BREAKING**: import paths for game logic and shared types change from `src/...` to `@ultimate-tricki/game-core` / `@ultimate-tricki/types`.
- Introduce a `packages/ui` for shared design tokens (colors, spacing, typography) consumed by web and desktop (React); mobile maps tokens to its own primitives (React Native has no DOM/CSS).
- `apps/web` is a first-class Next.js target deployed on Vercel — not a browser-degraded build of the desktop bundle. It reuses `packages/game-core`, `packages/types`, `packages/ui`, and the existing Supabase/WebSocket transport services (relocated to a shared or web-specific services module).
- `apps/mobile` is a new React Native app. Local-only persistence (settings, history) uses RN-appropriate storage (e.g. AsyncStorage/SQLite bindings) instead of Tauri IPC or browser storage; cloud sync and multiplayer go through the same Supabase/WebSocket contracts as web and desktop.
- **AI opponent features are desktop-only.** Web and mobile builds MUST NOT expose any AI difficulty selection, AI move computation, or a WASM/JS port of the Minimax/MCTS engine. This is enforced structurally: `packages/game-core` and `packages/types` never depend on `src-tauri`, and the AI option is absent from web/mobile UI, not merely disabled.
- Local PvP (hot-seat) and online multiplayer (Supabase/WebSocket) work identically across all three apps.
- Reconcile `openspec/specs/web-distribution/spec.md`: today it describes the Vite desktop bundle degrading gracefully when `window.__TAURI__` is absent. Going forward, "web" means the dedicated `apps/web` Next.js target; the environment-detection/degradation behavior is superseded by build-time target selection (an app is built as desktop, web, or mobile — not one bundle detecting its environment at runtime).

## Capabilities

### New Capabilities
- `mobile-native`: Defines the React Native app's platform boundaries — native storage adapters, IPC-equivalent service boundaries, and parity requirements with desktop/web (mirrors `desktop-native` for the mobile target).

### Modified Capabilities
- `architecture`: Adds monorepo package boundaries — pure game logic and shared types MUST live in `packages/game-core` / `packages/types`, imported by all apps rather than duplicated; clarifies that the Unidirectional Data Flow diagram's "IPC / Web" tier now branches into three environment adapters (Tauri IPC, Next.js/browser, React Native bridges).
- `ai-engine`: Adds an explicit platform-scoping requirement — the AI engine (all difficulty tiers) is available only in `apps/desktop`; web and mobile builds MUST NOT surface AI opponent UI or logic.
- `web-distribution`: Replaces the "single bundle detects Tauri vs browser" model with "web is a dedicated Next.js app built and deployed independently," while keeping the cloud-first persistence requirement for the web target.

## Impact

- **Affected code**: `src/utils/boardUtils.ts`, `src/types/`, `src/services/transport/*`, `src/stores/*` (consumers of relocated imports), `src-tauri/` (moves under `apps/desktop`, otherwise unchanged), build tooling (`vite.config`, `tsconfig`, root `package.json` → pnpm workspace + root scripts).
- **New dependencies**: Next.js (web), React Native + Metro/Expo tooling (mobile), pnpm workspace/Turborepo (or equivalent) for task orchestration across apps/packages.
- **Deployment**: New Vercel project for `apps/web`; mobile build/release pipeline (App Store/Play Store) is out of scope for this change (see Non-Goals).
- **CI**: Existing GitHub Actions release workflow needs updating to build/test each app independently.

## Non-Goals

- Shipping an AI opponent on web or mobile (would require a server-side engine — separate future proposal).
- Mobile app store submission/release process (signing, store listings, CI release pipeline) — this change covers the app existing and working locally, not shipping to stores.
- Rewriting the multiplayer transport protocol — web/mobile reuse the existing Supabase/WebSocket contracts as-is.
- Performance parity/optimization work for mobile (e.g. render performance tuning) beyond making the game functionally correct.

## Acceptance Criteria

- A single `pnpm install` at the repo root sets up all three apps and shared packages.
- `packages/game-core` has zero references to `@tauri-apps/*` or `src-tauri`, and is unit-tested independently of any app.
- `apps/web` runs `pnpm --filter web dev` and `pnpm --filter web build` (Next.js) and deploys to Vercel; local PvP and Supabase-backed multiplayer work end-to-end.
- `apps/mobile` runs on iOS/Android simulators via the standard RN toolchain; local PvP and multiplayer work end-to-end.
- Neither `apps/web` nor `apps/mobile` render any AI-related UI (difficulty picker, "vs AI" mode), and neither imports any AI engine code.
- `apps/desktop` continues to build and pass existing tests unchanged in behavior (AI engine, SQLite, native IPC all intact).
