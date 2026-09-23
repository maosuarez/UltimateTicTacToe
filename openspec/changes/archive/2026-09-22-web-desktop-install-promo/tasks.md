## 1. Component Implementation

- [x] 1.1 Create `apps/web/src/components/home/DesktopInstallBanner.tsx` displaying the desktop app promotion, feature highlight tags (Visual AI Builder, Local AI Engine, Offline Tournaments), OS detection via `detectPlatform()`, and direct download action; verify component renders.
- [x] 1.2 Add dismiss capability to `DesktopInstallBanner` persisting dismissed state in browser `localStorage`; verify dismiss persists across reloads.
- [x] 1.3 Add unit tests in `apps/web/src/components/home/__tests__/DesktopInstallBanner.test.tsx` covering detected platform button resolution, loading states, and dismiss interaction; verify tests pass.

## 2. Web Home Integration

- [x] 2.1 Embed `DesktopInstallBanner` into `apps/web/src/app/page.tsx` between the hero section and statistics grid; verify responsive visual hierarchy on desktop and mobile.
- [x] 2.2 Ensure the "All Platforms" secondary action links correctly to `/settings` Application tab or opens the download selector; verify link navigation.

## 3. Testing & Verification

- [x] 3.1 Run automated test suite for the web workspace (`pnpm --filter web test`); verify all web tests pass.
- [x] 3.2 Run TypeScript verification across the workspace (`pnpm tsc --noEmit`); verify clean build with zero type errors.
