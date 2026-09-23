## Why

Visitors and active players on the web version of Ultimate Tic Tac Toe are often unaware that the high-performance desktop native application offers substantial additional capabilities not available in the browser (such as the Visual AI Builder, local AI engine with Minimax/MCTS, zero-latency offline play, and local tournament execution). Adding a prominent, informative desktop installation and feature discovery banner on the web Home page guides players to download the desktop client and experience the full application ecosystem.

## What Changes

- **Desktop App Installation & Feature Discovery Banner on Web Home**:
  - Add a dedicated promotional banner/card on the web Home screen (`apps/web/src/app/page.tsx`).
  - Feature highlights: Visual AI Builder, offline play, native Rust engine, AI Laboratory, and zero-latency matches.
  - Automatic platform detection (Windows, macOS, Linux) with a prominent 1-click Download button pointing to the latest GitHub release artifact (via `/api/latest-release` and `useLatestRelease`).
  - Secondary action to "View All Downloads / Platforms" linking to `/settings` or opening a download modal.
  - Dismissible or compact mode so returning users can hide or collapse the banner if already aware.

## Capabilities

### New Capabilities
<!-- None: refines existing web distribution and UI presentation -->

### Modified Capabilities
- `web-distribution`: Adds requirement for the web Home screen to feature a desktop app promotion and download banner with automatic OS detection and feature highlight cards.
- `ui-design-system`: Defines layout, responsive typography, and design tokens for the desktop installation banner on the web dashboard.

## Impact

- Frontend Web (`apps/web`):
  - `apps/web/src/app/page.tsx`: Insertion of the `DesktopInstallBanner` component.
  - `apps/web/src/components/home/DesktopInstallBanner.tsx`: New component utilizing `useLatestRelease` and `detectPlatform`.
  - Localization / text assets for feature highlights and download callouts.
- Dependencies: None (reuses existing `@/hooks/useLatestRelease` and `/api/latest-release`).
