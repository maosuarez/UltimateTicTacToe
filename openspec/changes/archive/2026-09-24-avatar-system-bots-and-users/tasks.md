## 1. Avatar Library and Component Foundations

- [x] 1.1 Create curated SVG avatar presets in `@ultimate-tricki/ui` (including 4 bot avatars: `bot-easy`, `bot-med`, `bot-hard`, `bot-custom` and 12 player presets).
- [x] 1.2 Update `Avatar.tsx` in `apps/desktop` and `apps/web` with sanitized initials extraction (stripping punctuation/parentheses), bot detection, preset support, and broken image error fallback.
- [x] 1.3 Add unit tests in `Avatar.test.tsx` verifying that `Strategist (Hard)` never outputs punctuation initials like `S(` and correctly renders bot illustrations or sanitized letters.

## 2. Profile Avatar Picker Integration

- [x] 2.1 Create an interactive `AvatarPickerModal` displaying the preset grid with selection indicators and a custom URL input option.
- [x] 2.2 Integrate the Avatar Picker into `apps/desktop/src/pages/ProfilePage.tsx` and `apps/web/src/app/profile/page.tsx`, saving selection to `avatarUrl` via `userStore`.
- [x] 2.3 Add component tests verifying avatar selection updates the store and persists.

## 3. Bot Avatar Mapping in Match and Results

- [x] 3.1 Update `PlayerCard` in `apps/desktop/src/pages/GamePage.tsx` and `apps/web/src/app/play/page.tsx` so AI opponents display their dedicated robot illustration.
- [x] 3.2 Update `ResultPlayerCard.tsx` and Lobby screens to render bot avatars for AI opponents.

## 4. Verification and Build Validation

- [x] 4.1 Run automated test suites (`pnpm test`) across workspaces and verify all tests pass.
- [x] 4.2 Run TypeScript checks and production builds (`pnpm build`) to verify clean compilation without errors.
