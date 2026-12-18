# Tasks

## 1. Fix

- [ ] 1.1 Disable Node's experimental web storage for Vitest workers, or restore jsdom's `localStorage` in a setup file; the option must be harmless on Node 22, where the flag may not exist. Verify `pnpm test` passes on both versions.
- [ ] 1.2 Run the desktop and mobile suites on Node 26 and apply the same fix if they fail for the same reason; verify by their test output.
- [ ] 1.3 Add the supported Node range to the root `package.json` `engines` and `CONTRIBUTING.md`; verify `pnpm install` gives no engine warning on either version.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
