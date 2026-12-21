# Tasks

## 1. Types

- [x] 1.1 Add `'agent_failure'` to `TerminationReason` in `packages/types/src/online.ts`; fix exhaustive switches in desktop, web and mobile; `pnpm tsc --noEmit` in all three.
- [x] 1.2 Define `MakeMoveResult` in desktop types.

## 2. Store

- [x] 2.1 `gameStore.makeMove` returns `MakeMoveResult`; add `forfeitByAgent(error)` action setting winner, `terminationReason: 'agent_failure'` and the error details.
- [x] 2.2 Unit tests for both actions.

## 3. Hooks

- [x] 3.1 `useAgentGame`: handle the typed error and `invalid_move`, call `forfeitByAgent`, expose `error`.
- [x] 3.2 Apply the same to the built-in / custom-model path in `GamePage` using `useAIAgent.requestMove`.
- [x] 3.3 Hook tests with a mocked service: failure sets `error` and no second request is made.

## 4. UI

- [x] 4.1 Show kind, message and collapsible stderr/traceback tail in the game result modal (component ≤150 lines, extract a subcomponent if needed); add i18n keys.

## 5. Verification

- [x] 5.1 `pnpm tsc --noEmit` (desktop, web, mobile); desktop unit tests.
- [ ] 5.2 Manual: Python agent that raises, and one that sleeps 6 s.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
