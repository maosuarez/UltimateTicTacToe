# Tasks

## 1. Access

- [ ] 1.1 Add the policies described in design.md; verify with SQL tests for the owner, an accepted friend, a pending request, a stranger and a removed friend.

## 2. Client

- [ ] 2.1 Add presence functions to the Supabase service and reference-counted subscriptions to the friends store; verify with tests for multiple consumers, friend added, friend removed and sign-out.
- [ ] 2.2 Set away after the page has been hidden for 5 minutes; verify with fake timers.

## 3. Interface

- [ ] 3.1 Translate status texts and use real status in the sidebar and Friends page, and fix the two inactive buttons; verify with render tests in both languages.

## 4. Integration check

- [ ] 4.1 With a local Supabase and two browser sessions, check online, away, offline and friend removal.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
