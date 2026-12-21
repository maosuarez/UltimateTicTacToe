# Tasks

## 1. Navigation

- [x] 1.1 Extract the navigation items and footer from `Sidebar`, and add the top bar and drawer (focus kept inside, closes on Escape, on navigation and on tapping outside); verify with component tests.
- [x] 1.2 Keep Settings and Sign out in the collapsed sidebar; verify with a render test.
- [x] 1.3 Add My Profile and History to the Account section; verify with the navigation tests.

## 2. Match view

- [x] 2.1 Add a compact player bar with name, turn, clock and captured boards for widths where the side panel is hidden; verify both clocks are visible at 360, 860 and 1024px.
- [x] 2.2 Size the board from the available width and height, using `dvh`; verify cell width is at least 32px at 360px.
- [x] 2.3 Make moves and chat reachable at all widths; verify in a browser at 390px.

## 3. Other pages

- [x] 3.1 Replace fixed inline grids in Home, Create, Join, Lobby and Settings with responsive classes; verify no sideways overflow at 360px.
- [x] 3.2 Do the same for Ranking, Friends, History, Replays, Replay detail, Profile, Achievements, Account and the login pages; verify the same way.

## 4. Integration check

- [x] 4.1 Add a script or test that loads every route at the four widths with a faked backend and fails on sideways overflow or on overlapping controls; verify it passes, and compare 1440px screenshots before and after.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
