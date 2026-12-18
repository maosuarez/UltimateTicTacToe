# Proposal

> Priority: **P0 — tooling**. Source: web app review 2026-12-18. Order: 1 of 13 (web review set). Depends on: none.

## Why

33 of the 134 `apps/web` unit tests fail on Node 26 because of the test environment, not because of app bugs. Node 26 exposes an experimental global `localStorage` that is `undefined` without `--localstorage-file`, and it hides the jsdom one. Verified on 2026-12-18 with Node 26.13.1: with `NODE_OPTIONS=--no-experimental-webstorage` all 134 pass. CI pins Node 22, so it does not show up there, but agents working locally cannot trust a red suite.

## What Changes

- Make `apps/web` tests pass on Node 22 and Node 26 without a manually set environment variable.
- Document the supported Node versions.

## Non-goals

- Upgrading the Node version used in CI.
- Changing application code or assertions.

## Acceptance Criteria

- `pnpm test` in `apps/web` reports 134 of 134 (or more) passing on Node 22 and Node 26 from a clean shell.
- No test is skipped, deleted or weakened.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

_None._

## Impact

- `apps/web/vitest.config.ts` (worker `execArgv`) or a Vitest setup file
- `package.json` `engines`, `CONTRIBUTING.md`
