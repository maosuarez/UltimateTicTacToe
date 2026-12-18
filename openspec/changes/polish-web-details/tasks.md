# Tasks

## 1. Buttons and panel

- [ ] 1.1 Set `.btn` to inline flex with centered items and a gap, and remove local workarounds; verify with before and after screenshots of all button variants.
- [ ] 1.2 Simplify the match panel; verify with a render test for local and online games.
- [ ] 1.3 Correct the resign text, the empty lobby title, the online dot and the Saved Replays cards; verify with render tests.

## 2. Browser details

- [ ] 2.1 Load Inter and JetBrains Mono with `next/font`; verify in a production build that no request goes to Google Fonts.
- [ ] 2.2 Add a translated title for each route, updated on language change and while a match is active; verify with a test per route.
- [ ] 2.3 Add the 404 page and let it bypass the sign-in gate; verify signed in and signed out, and that the status is still 404.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
