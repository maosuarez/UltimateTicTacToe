## 1. Workspace Scaffolding

- [x] 1.1 Add `pnpm-workspace.yaml` declaring `apps/*` and `packages/*`, and verify `pnpm install` at the repo root resolves without errors.
- [x] 1.2 Create `apps/desktop/` and move existing `src/`, `src-tauri/`, `index.html`, `vite.config.ts`, `tsconfig*.json`, and desktop `package.json` into it unchanged; verify `pnpm --filter desktop dev` and `pnpm --filter desktop tauri build` (or `cargo check` if a full build is slow) still succeed with no behavior change.
- [x] 1.3 Update root `package.json` scripts to delegate to workspace filters (e.g. `pnpm --filter desktop <script>`); verify existing npm/pnpm scripts referenced in `AGENTS.md`/CI still resolve.
- [x] 1.4 Update the GitHub Actions release workflow and version-bump script for the new `apps/desktop` path; verify a CI run (or local dry run) completes.

## 2. Shared Packages

- [x] 2.1 Create `packages/types` and move the game-related interfaces out of `apps/desktop/src/types/`; update `apps/desktop` imports; verify `pnpm --filter desktop tsc --noEmit` passes.
- [x] 2.2 Create `packages/game-core` and move `boardUtils.ts` logic into it as `@ultimate-tricki/game-core`; update `apps/desktop` imports; verify the existing unit tests for board utils pass unchanged after the move (`pnpm --filter game-core test` or wherever they land).
- [x] 2.3 Add a dependency-boundary check (lint rule, dependency-cruiser config, or CI grep) that fails if `packages/game-core` or `packages/types` import `@tauri-apps/*`, `src-tauri`, or any `apps/*`-specific module; verify it fails on an intentionally-introduced bad import, then passes once removed.
- [x] 2.4 Create `packages/ui` with shared design tokens (colors, spacing, typography) extracted from `apps/desktop`'s Tailwind config; verify `apps/desktop` still renders identically using tokens re-exported from the package.
- [x] 2.5 Add shared JSON test vectors for game rules consumed by both the TS (`packages/game-core`) and Rust (`apps/desktop/src-tauri/src/game/`) test suites; verify both suites pass against the same vectors.

## 3. Web App (`apps/web`)

- [x] 3.1 Scaffold a Next.js app at `apps/web` with `@ultimate-tricki/game-core`, `@ultimate-tricki/types`, and `@ultimate-tricki/ui` as workspace dependencies; verify `pnpm --filter web dev` serves a placeholder page.
- [x] 3.2 Implement local PvP (hot-seat) game flow reusing `packages/game-core`; verify a full game can be played start-to-finish in the browser with correct win/draw detection.
- [ ] 3.3 Wire Supabase auth/persistence into `apps/web` (browser-native storage + Supabase, per `web-distribution` spec update); verify a signed-in user's match history round-trips. Code implemented (auth + matches), NOT verified end-to-end — no live Supabase project/credentials in this sandbox. See implementation report.
- [ ] 3.4 Wire the existing WebSocket multiplayer transport into `apps/web`; verify two browser sessions can complete an online match together. Code implemented (same Azure Web PubSub protocol as desktop's `ws.service.ts`), NOT verified end-to-end — no live `NEXT_PUBLIC_WS_HOST` in this sandbox. See implementation report.
- [x] 3.5 Verify the game-mode-selection UI in `apps/web` renders no AI/difficulty option, and that `apps/web`'s build output contains no `@tauri-apps/*` reference (per `web-distribution` and `ai-engine` spec updates) — e.g. via a build artifact grep in CI.
- [ ] 3.6 Deploy `apps/web` to a new Vercel project; verify the deployed URL serves the app and completes a local PvP game end-to-end.

## 4. Mobile App (`apps/mobile`)

- [ ] 4.1 Scaffold a React Native app at `apps/mobile` with `@ultimate-tricki/game-core` and `@ultimate-tricki/types` as workspace dependencies; verify it builds and runs on an iOS or Android simulator showing a placeholder screen.
- [ ] 4.2 Implement mobile-native presentational board/cell components consuming the shared store/hook contracts; verify local PvP is playable end-to-end on a simulator.
- [ ] 4.3 Implement a mobile-native storage adapter (AsyncStorage or on-device SQLite) for settings/history persistence; verify a saved preference persists across an app restart on the simulator.
- [ ] 4.4 Wire Supabase auth and the WebSocket multiplayer transport into `apps/mobile`; verify a mobile simulator can complete an online match against a web or desktop client.
- [ ] 4.5 Verify the game-mode-selection UI in `apps/mobile` renders no AI/difficulty option, and that no AI engine code is bundled in the mobile build.

## 5. Spec Sync

- [ ] 5.1 Run the OpenSpec sync workflow to merge this change's delta specs (`mobile-native`, `architecture`, `ai-engine`, `web-distribution`) into `openspec/specs/`; verify `openspec validate` passes with no outstanding deltas.
- [ ] 5.2 Archive the `multi-platform-distribution` change once desktop, web, and mobile all meet their Acceptance Criteria from `proposal.md`.
