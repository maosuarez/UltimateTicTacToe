## Context

The web app is a lightweight client for playing online PvP and reviewing stats, but desktop-exclusive features (such as the Visual AI Builder, Rust-powered AI opponents, and local tournament engine) cannot run on the web. Currently, the desktop download option is tucked away inside `/settings`.

See `proposal.md` for motivation and background.

## Goals / Non-Goals

**Goals:**
- Provide a dedicated, prominent `DesktopInstallBanner` on the web Home page (`apps/web/src/app/page.tsx`).
- Automatically detect the user's OS (`detectPlatform()`) and offer a direct one-click download of the corresponding latest release installer.
- Showcase desktop-exclusive capabilities with feature cards/pills: Visual AI Builder, Native AI Opponents, and Local Tournaments.
- Provide a secondary action linking to `/settings` to view all platform downloads.
- Allow users to dismiss the banner (persisting dismissed state in `localStorage`).

**Non-Goals:**
- Building a new backend API for downloads (reuses existing `/api/latest-release`).
- Porting desktop-exclusive features (Minimax/MCTS/Tauri SQLite) to WebAssembly in this change.

## Decisions

### 1. Banner Placement and Visual Hierarchy
- **Decision:** Place `DesktopInstallBanner` directly beneath the top hero card on the web Home page (`apps/web/src/app/page.tsx`), spanning the full content width.
- **Styling:** Styled with `var(--card)` background, a subtle primary gradient accent, feature icon chips (`brain`, `cpu`, `trophy`), and a prominent download CTA button.
- **Alternatives Considered:**
  - *Fixed floating bottom banner*: Intrusive on smaller screens and obstructs navigation.
  - *Modal popup on first visit*: Annoying user experience; in-page card is organic and non-blocking.

### 2. Platform Detection and Download Target Resolution
- **Decision:** Re-use `useLatestRelease()` and `detectPlatform()` from `apps/web/src/hooks/useLatestRelease.ts`.
  - If a download matching the detected platform exists (e.g., Windows `.msi` or `.exe`, macOS `.dmg`, Linux `.deb` / `.AppImage`), the primary button directly downloads that artifact.
  - If detection is ambiguous or fails, the primary button links to `/settings` to choose the desired platform.

### 3. Dismissibility and Persistence
- **Decision:** Include a small dismiss action `(x)` that saves a flag `tricki_desktop_banner_dismissed` in browser `localStorage`, ensuring returning players who already use the desktop app are not repeatedly shown the prompt.

## Risks / Trade-offs

- **[Risk] GitHub API rate limits on `/api/latest-release`:**
  - **Mitigation:** The route already caches releases server-side and has graceful fallbacks. If loading or error occurs, the banner shows a fallback "Download Desktop App" link pointing to the repository releases page.
