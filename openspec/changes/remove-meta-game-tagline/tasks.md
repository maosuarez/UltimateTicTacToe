# Tasks

## 1. Desktop

- [ ] 1.1 In `apps/desktop/src/pages/LoginPage.tsx`, change the brand caption from "Tic Tac Toe — the meta-game" to "Tic Tac Toe"; verify with `pnpm tsc --noEmit` in `apps/desktop` and visually in the login screen.

## 2. Web

- [ ] 2.1 Change the brand caption to "Tic Tac Toe" in `apps/web/src/components/auth/ViewLogin.tsx`; verify the login screen renders the new caption.
- [ ] 2.2 Change the brand caption to "Tic Tac Toe" in `apps/web/src/app/account/page.tsx`, `apps/web/src/app/confirmed/page.tsx` and `apps/web/src/app/reset-password/page.tsx`; verify with `pnpm tsc --noEmit` in `apps/web`.

## 3. Mobile

- [ ] 3.1 In `apps/mobile/src/screens/LoginScreen.tsx`, change the brand caption to "Tic Tac Toe"; verify with `pnpm tsc --noEmit` in `apps/mobile`.

## 4. Integration check

- [ ] 4.1 Run `grep -rn "meta-game" apps/ --include=*.ts --include=*.tsx` (excluding `node_modules`/build output) and verify zero matches; confirm brand header layout is otherwise unchanged.

## Workflow follow-up

- Sync the delta spec into `openspec/specs/ui-design-system/spec.md` (`/opsx:sync`).
- Archive the change after review (`/opsx:archive`).
