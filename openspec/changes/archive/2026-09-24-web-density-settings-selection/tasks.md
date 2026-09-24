## 1. Button Foundations and Segmented Control Styles

- [x] 1.1 Correct base `.btn` styling in `apps/web/src/app/globals.css` to use neutral background (`var(--card)`) and border (`var(--border)`), matching desktop, and verify buttons render neutrally unless marked `.primary`.
- [x] 1.2 Add `.segmented-group` and `.segmented-btn` styles in `apps/web/src/app/globals.css` with prominent active states and muted inactive states.

## 2. Settings Option Selection and Affordance

- [x] 2.1 Refactor Theme and Density selection rows in `apps/web/src/app/settings/page.tsx` to use the segmented control pattern so the selected option is prominently highlighted.
- [x] 2.2 Update player color swatches (Player X and Player O) in `apps/web/src/app/settings/page.tsx` with a high-contrast dual-ring selection indicator.
- [x] 2.3 Audit primary action buttons across web views (e.g. "Create Game", "Join", "Sign in") to ensure they retain `.btn.primary`.
- [x] 2.4 Add or update component tests in `apps/web` verifying that option selection changes state and applies the active indicator.

## 3. Density Token Compliance Across Web Views

- [x] 3.1 Update `SettingsRow` in `apps/web/src/app/settings/page.tsx` to utilize `calc(var(--density-pad) + 2px)` and `var(--density-gap)` instead of fixed padding and gap.
- [x] 3.2 Audit and adjust `apps/web/src/components/layout/Sidebar.tsx` friend list items and section padding to consistently respect `var(--density-item-py)` and `var(--density-pad)`.
- [x] 3.3 Refactor table rows in `apps/web/src/app/ranking/page.tsx` and cards in `apps/web/src/app/achievements/page.tsx` to scale spacing using `--density-*` tokens.
- [x] 3.4 Add a test verifying `useSettingsDomSync` updates `data-density` on `<html>` for `compact`, `comfortable`, and `spacious`.

## 4. Quality Verification and Build

- [x] 4.1 Run web test suite with `pnpm --filter @ultimate-tricki/web test` and ensure all tests pass.
- [x] 4.2 Run TypeScript checks and production build (`pnpm --filter @ultimate-tricki/web build`) to verify clean compilation.
