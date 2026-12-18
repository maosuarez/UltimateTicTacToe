# Tasks

## 1. Split the play page

- [x] 1.1 Move the player card, idle card, match info, move list, chat and resign dialog out of `play/page.tsx` without changing behavior; verify each file is within 150 lines and the existing tests pass.

## 2. Persistence

- [x] 2.1 Persist only unfinished local games, with a version number, and validate them on load by replaying the move history; verify with tests for restore, corrupt data, another version and online games not being stored.
- [x] 2.2 Restore before the first render decision, without a hydration mismatch or a flash of the idle card; verify with a render test and a browser reload.
- [x] 2.3 Clear the saved game on finish, resign, reset and sign-out; verify with store tests.

## 3. Flow

- [x] 3.1 Make Play Now resume or start a game, remembering the last local settings; verify with tests for both cases.
- [x] 3.2 Read `confirmResign` in the resign action for local and online games; verify with a test for each setting.
- [x] 3.3 Measure the played time, excluding time while the page was closed, and use it in both the saved match and the result modal; verify with fake timers, including an unlimited game.
- [x] 3.4 Pass a local rematch action to the result modal, swapping sides; verify with a test.
- [x] 3.5 Show the full move history; verify with a game of more than 24 moves.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
