# Tasks

## 1. Shared logic

- [x] 1.1 Add a `TimeControl` type (`unlimited`, or base and increment seconds), the presets, a label formatter and an `applyIncrement` function to the shared packages; verify with unit tests for each preset, custom values and unlimited.

## 2. Server

- [x] 2.1 Write the migration described in design.md, starting from the latest definition of each function and keeping its grants; verify on a local database.
- [x] 2.2 Add SQL tests: increment applied once per accepted move, none on a stale or rejected move, unlimited never expires, and the old call without the new parameters still works; verify they pass.

## 3. Web

- [x] 3.1 Use `TimeControl` in the stores and the local clock, and render ∞ when unlimited; verify with store tests using fake timers.
- [x] 3.2 Send and receive the increment in `game_started`, `match_started` and resume; verify with hook tests, including a message without the new field.
- [x] 3.3 Build Create and Join labels from the shared formatter; verify with render tests for custom rooms.

## 4. Desktop and mobile

- [x] 4.1 Apply the same store, transport and resume changes to desktop, and its Create and Join labels; verify with its tests.
- [x] 4.2 Apply the increment and the unlimited clock to mobile; verify with its tests.

## 5. Integration check

- [x] 5.1 Play a 5+3 online match between two clients on a local Supabase, reload one of them, and verify both clocks match `active_matches`.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
