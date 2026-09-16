## Context

Today the repo is a single Vite + React + Tauri v2 project: `src/` is the frontend, `src-tauri/` the native backend, with game rules duplicated in TS (`src/utils/boardUtils.ts`) and Rust (`src-tauri/src/game/`). The AI engine (Minimax/MCTS) and Python agent sandbox live entirely in `src-tauri/`. `openspec/specs/web-distribution/spec.md` already anticipates a browser fallback, but as a runtime-detection branch inside the same bundle, not a separate deployable app. See `proposal.md` - Why / What Changes for motivation.

## Goals / Non-Goals

**Goals:**
- One monorepo, one set of game rules, three deployable apps.
- Structural (not just UI-level) impossibility of the AI engine leaking into web/mobile.
- Minimal disruption to `apps/desktop`: it should build and behave identically after the move.

**Non-Goals:**
- Server-side AI engine for web/mobile (separate future proposal, see proposal.md - Non-Goals).
- Mobile store release pipeline.
- Turborepo/Nx build-caching optimization — start with plain pnpm workspaces; add a task runner later only if build times demand it.

## Decisions

### 1. pnpm workspaces monorepo, apps/ + packages/ layout
Use pnpm workspaces (`pnpm-workspace.yaml`) with `apps/{desktop,web,mobile}` and `packages/{game-core,types,ui}`. Alternative considered: three separate repos with a published npm package for shared logic — rejected because it adds release/versioning overhead (bump package, publish, bump consumers) for a single-team, pre-1.0 project where the shared logic changes frequently; a monorepo keeps changes atomic across app + shared package in one PR. This matches the project's existing "pnpm exclusively" convention (AGENTS.md §1.6).

### 2. `packages/game-core` as the sole source of game rules
Move `src/utils/boardUtils.ts` and the game-related slice of `src/types/` into `packages/game-core` and `packages/types`, published as internal workspace packages (`@ultimate-tricki/game-core`, `@ultimate-tricki/types`, no npm publish needed — pnpm workspace `link:` protocol). `apps/desktop` keeps its Rust mirror in `src-tauri/src/game/` for the AI engine's internal use (Rust needs its own board representation for MCTS/Minimax performance) — the two implementations already coexist today per `game-engine` spec ("both TypeScript and Rust implementations"); this change doesn't unify them, it only guarantees the TS side is shared instead of duplicated per-app.

### 3. Enforcing "AI is desktop-only" structurally, not by convention
Two enforcement layers:
- **Dependency direction**: `packages/game-core` and `packages/types` must never import from `apps/desktop` or `src-tauri`. This is checked by CI (a simple `grep`/dependency-cruiser rule is enough at this scale) rather than a runtime flag, so it can't regress silently.
- **UI absence, not a disabled state**: `apps/web` and `apps/mobile` game-mode-selection components simply don't import or render an AI-mode option — there is no shared "AI mode" component with a feature flag to forget to check. Alternative considered: a `FEATURE_AI_ENABLED` flag shared across apps — rejected because a flag can be flipped by mistake or left stale; omitting the code path entirely is safer and matches "no half-finished implementations" from AGENTS.md.

### 4. `apps/web` on Next.js, replacing the runtime-detection web-distribution model
`web-distribution`'s original design (one Vite bundle, `window.__TAURI__` detection) made sense when web was a "does it also run in a browser" afterthought. Now that web is a first-class target with its own deploy target (Vercel) and its own framework (Next.js, for SSR/SEO on marketing/lobby pages and Vercel's zero-config deploys), build-time target selection is simpler and removes an entire class of runtime environment-detection bugs. `apps/web` imports `packages/game-core`/`types`/`ui` directly; it does not import anything from `apps/desktop`.

### 5. `apps/mobile` on React Native, sharing logic not UI
React Native shares JS/TS logic (`packages/game-core`, `packages/types`, store/service layer patterns) but not DOM-based UI (`packages/ui`'s Tailwind-based components don't run in RN). `apps/mobile` implements its own presentational components (`src/components/game/` equivalents) that consume the same store/hook contracts, per the existing Presentational and Domain Separation rule in `architecture` — this was already required to hold across desktop, so extending it to mobile is not a new pattern, just a new consumer.

## Risks / Trade-offs

- **[Risk] Two game-rule implementations (TS in `packages/game-core`, Rust in `src-tauri/src/game/`) can drift** → Mitigation: `game-engine` spec already requires both to satisfy the same scenarios; add a cross-checked test fixture (shared JSON test vectors) consumed by both the TS and Rust test suites so drift fails CI instead of shipping silently. (Tracked as a task, not a blocker for this change.)
- **[Risk] Monorepo build times grow as apps/packages multiply** → Mitigation: deferred (Non-Goal); revisit with Turborepo/Nx if `pnpm -r build` becomes a bottleneck.
- **[Risk] Moving `src-tauri/` under `apps/desktop/` changes CI paths and release scripts** → Mitigation: update the GitHub Actions release workflow and version-bump script as part of this change's tasks; verify a full desktop release build before merging.
- **[Trade-off] No shared UI component library between mobile and web/desktop** → Accepted: RN's rendering model doesn't support the existing Tailwind/DOM component set; only design tokens (colors, spacing) are shared via `packages/ui`, not components.

## Migration Plan

1. Introduce `pnpm-workspace.yaml` and move existing `src/` + `src-tauri/` into `apps/desktop/` with no behavior change; verify `pnpm --filter desktop build` and `cargo check` still pass.
2. Extract `packages/game-core` and `packages/types` from `apps/desktop`'s current `src/utils/boardUtils.ts` / `src/types/`; repoint `apps/desktop` imports; re-run desktop test suite to confirm zero behavior change.
3. Extract `packages/ui` design tokens.
4. Scaffold `apps/web` (Next.js), wire it to `packages/game-core`/`types`/`ui`, implement local PvP first, then Supabase/WebSocket multiplayer.
5. Scaffold `apps/mobile` (React Native), same order: local PvP, then multiplayer.
6. Update CI (GitHub Actions) to build/test each app independently; add the game-core dependency-boundary check.
7. Update `openspec/specs/` via sync/archive once the change is implemented and validated.

Rollback: each step is independently revertable via git since no step deletes `apps/desktop`'s working state before the next is verified; if `apps/web` or `apps/mobile` scaffolding stalls, `apps/desktop` is unaffected and can ship on its own.

## Open Questions

- Expo vs bare React Native for `apps/mobile` — deferred to the mobile scaffolding task; doesn't change specs or the package boundary decisions above.
- Whether `packages/ui` design tokens are shared as a JSON/TS token file consumed differently per platform, or as a Tailwind preset (web/desktop only) plus a separate RN theme object — deferred to the `apps/mobile` scaffolding task.
