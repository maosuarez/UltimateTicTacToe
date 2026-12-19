# Tasks

## 1. Fix

- [x] 1.1 Replace `--bg-2` with `--surface`, `--fg` with `--text` and `--fg-muted` with the matching text token; verify with screenshots of the dialogs in both themes.
- [x] 1.2 Add a test for web and desktop that compares every `var(--name)` without a fallback against the defined names; verify that it fails with one of the old names.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
