# Proposal

> Priority: **P0**. Source: technical evaluation 2026-12-18, finding #4 (frontend part). Order: 4 of 14. Depends on: `python-agent-failure-reporting` (typed errors).

## Why

When an agent move fails, the game freezes with no feedback:

- `gameStore.makeMove` (`apps/desktop/src/stores/gameStore.ts`) returns `void` and silently ignores a move for which `applyMove` reports `isValid: false`.
- `useAgentGame` only logs failures with `console.error`. Its effect depends on `[game.turn, gameWinner, botSide, sessionId]`; since a failed move does not change `game.turn`, the effect never fires again and the game hangs with the "thinking" indicator gone and no message.

## What Changes

- `gameStore.makeMove` returns a discriminated result `{ ok: true } | { ok: false; reason: 'game_over' | 'invalid_move' }` instead of `void`. Existing callers that ignore the result keep compiling.
- `useAgentGame` exposes `{ isThinking, error }` where `error` is the typed `PythonAgentError` (or a local `invalid_move` error), and stops the request loop on failure.
- On any agent failure the game ends as a forfeit of the agent side, using a new termination reason `agent_failure`.
- `GamePage` shows the error (kind, message and, when present, a collapsible stderr/traceback tail) in the game result modal.
- The same handling applies to built-in / custom-model agents driven by `useAIAgent` (rejected `requestMove` promises currently only log).

## Non-goals

- Automatic retries or fallback moves on behalf of the agent.
- Error reporting for online games.

## Acceptance Criteria

- A Python agent that raises in `act()` ends the game within one turn, and the result modal shows the exception message and traceback tail.
- A Python agent that times out ends the game with the `timeout` kind shown.
- A move rejected by `applyMove` ends the game as `agent_failure` with `invalid_move`, instead of freezing.
- Unit tests: `gameStore.makeMove` returns the right result; `useAgentGame` sets `error` and does not re-request after a failure.
- `pnpm tsc --noEmit` passes in all three apps (the `TerminationReason` union is shared).

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `ai-engine`: adds the agent move failure handling requirement.

## Impact

- `apps/desktop/src/stores/gameStore.ts`
- `apps/desktop/src/hooks/useAgentGame.ts`, `useAIAgent.ts`
- `apps/desktop/src/pages/GamePage.tsx` and the game result modal component
- `packages/types/src/online.ts` (`TerminationReason`) — check exhaustive switches in web and mobile
- i18n keys for the new messages (desktop locales)
