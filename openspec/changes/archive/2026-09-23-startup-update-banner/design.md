# Technical Design: Startup Update Notification Banner

## Context

See [proposal.md](file:///home/maosuarez/Programas/ultimate-tricki-app/openspec/changes/startup-update-banner/proposal.md) for motivation.

The desktop application already bundles `@tauri-apps/plugin-updater` and `@tauri-apps/plugin-process`. The updater endpoint is configured in `tauri.conf.json` (`https://ultimate-tic-tac-toe-web-eight.vercel.app/api/updater-manifest`), which serves release manifests populated directly from GitHub Releases, including the markdown release body (notes).

Currently, `useAppUpdater.ts` handles update checks, downloading, and restarting exclusively within `SettingsPage.tsx` using local hook state. If the player does not visit Settings, they never learn that a new release is available.

## Goals / Non-Goals

**Goals:**
- Centralize updater state and orchestration in a global Zustand store (`useUpdaterStore`) adhering to the unidirectional data flow.
- Automatically check for updates on startup without stalling app initialization or blocking user input.
- Present a sleek, user-friendly `UpdateBanner` in the desktop UI when an update is available.
- Display the target version and a summary of what changed in the version (from release notes).
- Provide a 1-click update flow with visual progress bar and automatic relaunch.
- Allow session dismissal without permanently suppressing the update in Settings.
- Full localization in Spanish and English (`es.json`, `en.json`).

**Non-Goals:**
- Mandatory blocking modals that force the player to update before playing.
- Web app updater checks (handled natively by Vercel web deployments).

## Decisions

### 1. Global Zustand Store (`useUpdaterStore`) vs Component Hook
- **Decision**: Elevate the updater state from `useAppUpdater.ts` into `src/stores/updaterStore.ts`.
- **Rationale**: Multiple components (`UpdateBanner` at the root layout and `SettingsApplication` in `SettingsPage`) need to observe the same update state (status, progress, version, notes) and invoke actions (`checkForUpdate`, `installUpdate`). A Zustand store provides single-source reactivity, avoids duplicate network requests to the manifest, and maintains dismissal state across navigation.
- **Alternatives Considered**: Keeping `useAppUpdater` with Context API was rejected because Zustand is the established state management library across the project (`src/stores/`).

### 2. Startup Trigger Strategy
- **Decision**: Invoke `checkForUpdate()` inside a single mount `useEffect` in `App.tsx` (desktop environment only).
- **Rationale**: Startup execution ensures immediate awareness. The check is completely asynchronous and non-blocking, so app boot time is unaffected.
- **Error Handling**: Network errors, DNS resolution failures, or offline states are caught and logged silently to debug console without interrupting the player or popping error modals on startup.

### 3. Changelog / Notes Presentation
- **Decision**: Extract `update.body` and render a formatted summary in `UpdateBanner`. If notes exceed ~150 characters or multiple bullet points, render an expandable "Ver cambios" / "Ver detalles" accordion toggle to keep the banner compact by default.
- **Rationale**: Release notes from GitHub often contain multi-line changelogs. An expandable view keeps the banner compact while providing the player with exact details on what changed before updating.

### 4. Layout Placement & Non-Intrusive UX
- **Decision**: Place `UpdateBanner` directly above the main view content in `App.tsx` inside `<main className="main">`.
- **Rationale**: This placement guarantees visibility regardless of the active screen (Home, Game, Profile, etc.) while leaving the global sidebar navigation fully interactive. Dismissing the banner hides it for the active app session.

## Architecture & Data Flow

```
   ┌────────────────────────────────────────────────────────┐
   │                      App.tsx                           │
   │  (triggers checkForUpdate() on mount via store action) │
   └──────────────────────────┬─────────────────────────────┘
                              │
                              ▼
                 ┌─────────────────────────┐
                 │    useUpdaterStore      │
                 └────────────┬────────────┘
                              │
             ┌────────────────┴────────────────┐
             ▼                                 ▼
┌─────────────────────────┐       ┌─────────────────────────┐
│     UpdateBanner        │       │    SettingsApplication  │
│  - CTA: "Actualízala"   │       │  (SettingsPage.tsx)     │
│  - Changelog excerpt    │       │  - Full version card    │
│  - "Actualizar ahora"   │       │  - Manual check button  │
│  - Inline progress bar  │       └─────────────────────────┘
└────────────┬────────────┘
             │ (user clicks update)
             ▼
┌────────────────────────────────────────────────────────┐
│             @tauri-apps/plugin-updater                 │
│  - downloadAndInstall() with progress callback         │
│  - relaunch() on completion                            │
└────────────────────────────────────────────────────────┘
```

## Risks / Trade-offs

- **[Risk] Unhandled network failures on launch (offline / airplane mode)**
  - *Mitigation*: The startup check in `updaterStore` catches any fetch error and sets status to `'idle'` or silently captures the error without displaying an invasive error toast.
- **[Risk] Long or complex Markdown in GitHub release notes**
  - *Mitigation*: Sanitized string truncation with a toggleable modal or expandable drawer for full release notes, preventing layout overflow.
- **[Risk] Update triggered while player is in an active multiplayer match**
  - *Mitigation*: The banner is dismissible; the player can postpone the update until their match finishes, or initiate it right before exiting.
