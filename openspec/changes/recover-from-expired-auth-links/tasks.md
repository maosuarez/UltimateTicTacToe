# Tasks

## 1. Routing

- [ ] 1.1 Replace the single `/auth/callback` check in `AuthGuard` with a list of public auth routes; verify with a test that those routes render without a session and that `/friends` still shows the login form.

## 2. Recovery actions

- [ ] 2.1 Extract the shared auth card and add the new-link form to `/reset-password`; verify with a render test for the expired, valid and sent states.
- [ ] 2.2 Add a resend-confirmation service function and use it in `/confirmed`; verify with a mocked service test that the answer is the same for known and unknown emails.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
