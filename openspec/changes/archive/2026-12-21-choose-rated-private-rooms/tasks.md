# Tasks

## 1. Database

- [x] 1.1 Write the migration described in design.md, starting from the newest definition of each function and keeping its grants; verify on a local database.
- [x] 1.2 Add SQL tests: a casual match changes statistics but not ratings, a rated match changes both, and a call without the new parameter is rated; verify they pass.

## 2. Shared protocol

- [x] 2.1 Add the optional `rated` field to the room and match messages and to the stores, and restore it when a match resumes; verify with hook tests, including messages without the field.

## 3. Screens

- [x] 3.1 Add the choice to the Create page on web and desktop and to the mobile menu, only for private rooms and with Casual selected; verify with render tests.
- [x] 3.2 Show Rated or Casual in the lobby, match and result screens, replacing the fixed "Ranked" label; verify with render tests for both values and both languages.

## 4. Verification

- [x] 4.1 On a local Supabase, play one casual and one rated private match between two accounts and reload one client in each; verify the ratings, and run the type checks and tests.
- [x] 4.2 Ask the project owner before applying the migration to the hosted database.
  - Approved by the owner and applied on 2026-12-21.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
