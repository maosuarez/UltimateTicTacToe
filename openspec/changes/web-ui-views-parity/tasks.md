## 1. Database Dynamic Ranking & Conditional Stats

- [x] 1.1 Update `getGlobalRanking` in `apps/web/src/services/supabase.service.ts` to robustly parse `user_stats` (handling array or object join payloads) and generate default statistics if null; verify live ranking entries render dynamically.
- [x] 1.2 Guard personalized stats queries in `useRanking.ts` and `useCurrentUser.ts` so private data is only requested when `session?.userId` is present; verify unauthenticated visits do not trigger 401/403 network errors.

## 2. Web Sidebar Navigation Streamlining

- [x] 2.1 Update `Sidebar.tsx` in `apps/web` to remove "History" and "My Profile" from the Game section, keeping only Home, Play, Create Game, Join Game, and Current Lobby; verify active route highlights and badges.
- [x] 2.2 Wire the sidebar footer gear button to navigate to `/settings`; verify clicking it routes cleanly to the Settings page.

## 3. Settings View Parity

- [x] 3.1 Implement `apps/web/src/app/settings/page.tsx` porting `ViewSettings` from desktop with Appearance (theme, density, colors), Audio (volume sliders), Gameplay (coordinates, last move), Accessibility, Account, and Developer tabs; verify preferences persist in `settingsStore`.

## 4. Play Page Overhaul & Empty State

- [x] 4.1 Implement the desktop animated "No Active Game" empty state card in `apps/web/src/app/play/page.tsx` with SVG grid animations, blue/red piece appearance keyframes, and "Create Game" / "Join Game" action buttons; verify idle state rendering.
- [x] 4.2 Port the full 3-column match layout (PlayerCards with timer/captures, capture progress bar, UltimateBoard, Move History, and Resign modal) into `apps/web/src/app/play/page.tsx` for active matches; verify hot-seat and online match interactivity.

## 5. Create, Join, and Lobby Page Parity

- [x] 5.1 Implement `apps/web/src/app/create/page.tsx` with the 2-column wide layout (Game Mode, AI Difficulty, Time Control steps, sticky Summary card, and keyboard shortcuts); verify room creation flows.
- [x] 5.2 Implement `apps/web/src/app/join/page.tsx` with the 6-cell `CodeInput`, category filters (All, Blitz, Rapid, Ranked), search input, and real-time Supabase room subscription table; verify public room joining.
- [x] 5.3 Implement `apps/web/src/app/lobby/page.tsx` featuring the signature X vs O ping-pong ball bouncing CSS keyframe idle animation (`piece-enter-l`, `piece-enter-r`, `ping-ball`, `x-react`, `o-react`); verify smooth 60fps animation.

## 6. Central Layout & Centering Architecture

- [x] 6.1 Update `apps/web/src/app/globals.css` to remove narrow column restrictions from `.page` and `.main`, allowing responsive 1080px and full-width board layouts; verify page width scaling across desktop resolutions.
- [x] 6.2 Ensure the fullscreen authentication shell uses `min-height: 100vh; display: grid; place-items: center; width: 100%;` so the login card is centered horizontally and vertically across the entire viewport.

## 7. Verification and Quality Checks

- [x] 7.1 Run TypeScript type checking across the web workspace (`pnpm --filter web tsc --noEmit`) and verify 0 errors.
- [x] 7.2 Run unit tests (`pnpm test`) across web components to ensure no regressions in game logic or rendering.
