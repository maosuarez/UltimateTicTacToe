# Tasks

## 1. State

- [x] 1.1 Add a typed failure reason (`config`, `broker`, `no_host`) to `network.store` and set it from `createRoom` and `joinRoom`; verify with store and hook tests using a mocked transport.
- [x] 1.2 Start a 10 second timer on join, cancelled by the first `room_state` or `game_started`, and cleared on leave and unmount; verify with fake timers.
- [x] 1.3 Add `retryConnection`, which reuses the same room code and player id and does not add a duplicate player; verify with a hook test.

## 2. Lobby UI

- [x] 2.1 Split the lobby page and render each connection state, with i18n keys in both locales; verify with a render test per status, including that `error` never renders "Online".
- [x] 2.2 Show a notice when the public listing fails to publish; verify with a hook test where `rooms.create` rejects.

## 3. Integration check

- [x] 3.1 In a browser, with a fake broker failure and an unknown code, check the failed state, Retry and the not-found state.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
