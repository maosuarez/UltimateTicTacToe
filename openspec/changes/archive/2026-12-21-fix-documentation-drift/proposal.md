# Proposal

> Priority: **P2**. Source: technical evaluation 2026-12-18, finding #11 (plus two extra drifts found while verifying it). Order: 14 of 14. The isolation claim in the agent docs is handled by `align-python-agent-trust-model`.

## Why

Specs and docs, which are the project's SSOT, describe things that do not exist:

1. `ai-engine` → "Multi-Tiered AI Difficulties" requires four tiers including `expert` (MCTS, 1,000–5,000 simulations, UCB1). `agents/registry.rs` only registers `builtin.flat_mc.easy`, `builtin.minimax.medium`, `builtin.minimax.hard`.
2. The same requirement describes `easy` as "random legal move with 30% heuristic bias"; the code uses Flat Monte Carlo with 50 simulations per move (`flat_mc.rs`, `SIMS_PER_MOVE_EASY`).
3. README tech stack, `AGENTS.md`, `openspec/config.yaml` and the `multiplayer` spec name Azure WebPubSub; the transport is MQTT over WebSocket (`services/transport/ws.service.ts`, `wss://mqtt.maosuarez.com` in the CSP).
4. README clone instructions use `github.com/your-username/ultimate-tricki-app`; the repository is `maosuarez/UltimateTicTacToe`.

## What Changes

- `ai-engine`: describe the three implemented tiers as they are; remove `expert` from every requirement that lists tiers. (Decision: document reality now; an MCTS tier can be proposed separately as a feature.)
- `multiplayer`: replace the Azure WebPubSub example with the MQTT-over-WebSocket relay.
- README, `AGENTS.md`, `openspec/config.yaml`: same transport correction; fix the clone URL and directory name.
- Add a lightweight CI check: README must not contain `your-username`.

## Non-goals

- Implementing an MCTS `expert` tier.
- Rewriting docs beyond these inaccuracies.

## Acceptance Criteria

- `grep -rni "azure\|webpubsub" README.md AGENTS.md openspec/config.yaml openspec/specs` returns nothing.
- `grep -rn "expert" openspec/specs/ai-engine` returns nothing (or only a "not implemented" note).
- README clone command works verbatim.
- `openspec validate fix-documentation-drift` passes.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `ai-engine`: "Multi-Tiered AI Difficulties", "Dynamic Custom AI Execution", "Desktop-Only Availability" (tier lists).
- `multiplayer`: "Pluggable Transport Abstraction" (relay example).

## Impact

- `openspec/specs/ai-engine/spec.md`, `openspec/specs/multiplayer/spec.md`, `openspec/config.yaml`, `README.md`, `AGENTS.md`, CI workflow. No code changes.
