## 1. Web Icon Alignment & Styling Fixes

- [x] 1.1 Fix `Mark.tsx` in `apps/web` to wrap SVGs with `className="mark"` and match desktop SVG sizing and alignment rules; verify sidebar sample MetaBoard renders centered without bottom squashing.
- [x] 1.2 Update `MetaBoard.tsx` in `apps/web` to accept and pass theme colors, verifying proper background contrast and cell border rendering.

## 2. Web Authentication Gate & Login Parity

- [x] 2.1 Implement `ViewLogin` component in `apps/web` with Sign In, Create Account, and Guest tabs, password strength indicator, and live username availability check; verify form validations.
- [x] 2.2 Create client-side `AuthGuard` / `AppShell` in `apps/web/src/app/layout.tsx` enforcing authentication or guest mode before exposing any route; verify unauthenticated visits are blocked.
- [x] 2.3 Implement session persistence for registered users via Supabase auth storage and guest mode state management in web stores; verify reload behavior retains active session.

## 3. Web Navigation & Route Parity with Desktop

- [x] 3.1 Update `Sidebar.tsx` in `apps/web` to match desktop navigation taxonomy: Game (Home, Play, Create Game, Join Game, Current Lobby, History, Profile) and Account (Achievements, Global Ranking, Friends, Saved Replays); verify navigation links and badges.
- [x] 3.2 Add web sidebar footer with user avatar, display name, ELO rating/guest label, settings gear modal button, and sign-out button; verify sign-out triggers confirmation modal.
- [x] 3.3 Create `/create`, `/join`, and `/lobby` pages in `apps/web` connected to `useOnlineGame` and transport services; verify parity with desktop multiplayer flow. (Scope note: desktop's public-room browsing table and AI/local mode picker on Create were left out — not in the formal spec Scenarios, and AI is desktop-only per the ai-engine non-goal. Room create/join/lobby/chat mechanics have full parity.)
- [x] 3.4 Implement quick `SettingsModal` in `apps/web` for coordinates, highlight last move, and audio toggling; verify settings persist. (Scope note: `mutedAll` persists and is exposed in the UI, but web has no audio engine yet to actually mute — desktop's audio system was never ported to web.)

## 4. Mobile Board Layout & Touch Optimization

- [x] 4.1 Refactor `apps/mobile/src/components/game/Board.tsx` and `SubBoard.tsx` to remove internal padding and outer margins, expanding sub-boards and cells to fill available viewport width and maximize touch target areas.
- [x] 4.2 Audit and align color tokens across mobile screens with `@ultimate-tricki/ui` design system. (Audit result: all 4 screens already source every color from `colors`/`radii` — the only literal is `#fff` button-on-color text, which matches desktop/web's own convention. No changes needed.)

## 5. Mobile Authentication Gate

- [x] 5.1 Implement `LoginScreen.tsx` in `apps/mobile` with Sign In, Sign Up, and Guest mode using React Native components and shared design tokens.
- [x] 5.2 Add auth check guard in mobile navigation root to require login or guest selection before accessing `HomeScreen` or game screens.

## 6. Verification and Regression Testing

- [x] 6.1 Run TypeScript type checking across monorepo packages (`pnpm tsc --noEmit`) and verify zero errors. (Ran per-app — `packages/*` have no tsconfig of their own, type-checked as part of each app. Desktop: clean, untouched. Web: clean after clearing a stale `.next/types` cache left over from the deleted `/online` route. Mobile: clean.)
- [x] 6.2 Execute unit and integration tests across web and mobile packages (`pnpm test`); verify all suites pass. (Mobile: 2 suites / 9 tests pass, including the existing Board test after the padding refactor. Web: no test suite exists yet — `pnpm test` is a placeholder — so there is nothing to regress there.)
