# Tasks

## 1. Database

- [x] 1.1 Write the migration described in design.md, starting from the newest definition of each function and keeping its grants; verify on a local database.
- [x] 1.2 Add SQL tests for every number in the acceptance criteria, the floor of 100, simultaneous finishes and a client-supplied change; verify they pass.

## 2. Apps

- [x] 2.1 Read the stored change for the finished match and show it in the result window of web, desktop and mobile; verify with render tests for a gain, a loss and an unrated match.
- [x] 2.2 Replace the "±18" text in English and Spanish, and pass the host's real rating when creating a room; verify with tests.

## 3. Release

- [ ] 3.1 Ask the project owner before applying the migration to the hosted database; afterwards play one match between two test accounts and compare the result with the formula.
  - Partly done: approved by the owner and applied on 2026-12-21. Remaining: the match between two test accounts.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
