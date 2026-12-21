# Tasks

## 1. Broker check (project owner)

- [ ] 1.1 Confirm the EMQX version (5.7 or later preferred) and that JWT authentication with an `acl` claim can be enabled, set the default for unmatched topics to deny without breaking the current shared user, and review what that user may access; verify by connecting to a test broker with a hand-made token. Stop and update this design if it is not supported.
  - Partly checked, still open for the owner: JWT + `acl` claim + `no_match = deny` + a legacy password user next to JWT work on a throwaway EMQX 6.2.1 container (not 5.x, and not your broker). Still to confirm on the real broker: its version, that the default ACL file's final catch-all allow rule can be removed, and what the current shared user may access. See `docs/multiplayer-broker-setup.md`.

## 2. Endpoint

- [x] 2.1 Add the credential endpoint described in design.md, with validation and rate limiting; verify with tests for no session, guest, valid room code, match participant and non-participant.
- [x] 2.2 Allow the desktop origins and the mobile client; verify with tests for allowed and unknown origins.

## 3. Clients

- [x] 3.1 Web: get a credential before connecting, renew it before it expires and change topic as described in design.md; verify with tests using a mocked transport, including a move sent during the change.
- [x] 3.2 Desktop: the same, removing the build-time variables; verify with its tests and by searching the built files.
- [x] 3.3 Mobile: the same; verify with its tests.

## 4. Rollout (project owner approves each step)

- [ ] 4.1 Configure the broker and release the endpoint and web; verify that a web player and an older desktop client can still play together.
- [ ] 4.2 Release desktop and mobile, and wait until old versions are no longer supported.
- [ ] 4.3 Remove the old endpoint and secrets, and change the shared password; verify that the old login is rejected and online play works between all apps.
- [ ] 4.4 Document setup and key rotation in `docs/`; verify by following the document in a test environment.
  - Written in `docs/multiplayer-broker-setup.md`. Only the broker part (section 2) was followed, in a throwaway container; the hosting variables, rollout and key rotation steps were not run.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
