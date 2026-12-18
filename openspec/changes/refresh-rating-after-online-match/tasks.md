# Tasks

## 1. Web

- [ ] 1.1 Add a service function that reads one finished match by id, and a hook that waits for it with a limited number of retries and then calls `invalidateProfile()`; verify with unit tests for found, found after a retry, and never found.
- [ ] 1.2 Use it for every ending of an authoritative match, keeping the match id after `clearActiveMatch`; verify with a test per ending that the sidebar rating changes.

## 2. Desktop

- [ ] 2.1 Make the online branch in `GamePage.tsx` wait for the stored match before `refreshAfterMatch`; verify with a test where the match appears only on the second read.

## 3. Verification

- [ ] 3.1 Play an online match between two accounts on a local Supabase and check both sidebars without reloading; run the type checks and tests.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
