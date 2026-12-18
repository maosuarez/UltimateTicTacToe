# Tasks

## 1. Session state

- [ ] 1.1 Derive `isGuest` from the session in `init`, `setSession`, `onAuthStateChange`, `signIn` and `completeOAuth`; verify with store tests for an anonymous session, a registered session and a guest who links an identity.
- [ ] 1.2 Expose whether the email is confirmed in `AuthSession`; verify with a mapper unit test.

## 2. Player name

- [ ] 2.1 Add a `usePlayerName` hook with the fallback order above and use it in Create, Join and Sidebar; verify with tests that an empty email never yields an empty name.
- [ ] 2.2 Fix the guest and "verified" states in Settings > Account; verify with a render test for guest, unconfirmed and confirmed users.

## 3. Integration check

- [ ] 3.1 In a browser: guest login, reload on `/create`, start a local game; verify the board opens with the guest's username.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
