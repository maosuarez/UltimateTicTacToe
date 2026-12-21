# Tasks

## 1. Design

- [x] 1.1 Create the three illustrations as SVG with the theme and player color tokens, and a preview of each empty state in both themes at 360 and 1280px; show it to the owner and get their approval before continuing.
- [x] 1.2 Build `EmptyState` in a full and a compact size for web and desktop, and extend the mobile one; verify with render tests, including reduced motion and hidden decoration for screen readers.

## 2. Main screens

- [x] 2.1 Use it in Saved Replays and Friends on web and desktop; verify with render tests that each action works, and that guests see only actions they can use.
- [x] 2.2 Use it for public games on web and desktop, with separate states for no rooms, no filter results and failed request; verify with a test per state and one where a room appears while the empty state is shown.

## 3. Other screens

- [x] 3.1 Replace the remaining empty texts on web and desktop; verify with render tests.
- [x] 3.2 Apply the design to the mobile screens; verify with render tests.

## 4. Verification

- [x] 4.1 Compare screenshots of every empty state at the four widths in both themes, and run the type checks and tests of the three apps.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
