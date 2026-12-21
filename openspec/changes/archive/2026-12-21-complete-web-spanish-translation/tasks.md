# Tasks

## 1. Translate

- [x] 1.1 Login, account, password reset, confirmation and `AuthGuard`; verify with render tests in Spanish.
- [x] 1.2 Play, result modal, resign and blocked-match dialogs; verify the same way.
- [x] 1.3 Settings, Friends, History, Replay detail, Profile and the desktop banner; verify the same way.

## 2. Behavior

- [x] 2.1 Map service error codes to translation keys, with a generic fallback; verify with a test for each known code and an unknown one.
- [x] 2.2 Format dates and numbers with the selected language; verify with unit tests for both.
- [x] 2.3 Detect the browser language on the first visit, after hydration; verify with tests for a new visitor, a returning visitor and an unsupported language.

## 3. Guard

- [x] 3.1 Add an automated check for hardcoded interface text to CI, with a short list of exceptions such as the game's name; verify it fails on a sample string.
- [x] 3.2 Open every route in Spanish with a faked backend and review the screenshots; verify that no English text remains and nothing is cut off at 360px.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
