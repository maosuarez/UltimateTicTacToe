# Tasks

- [x] 1. Confirm against code: tiers in `agents/registry.rs`, `SIMS_PER_MOVE_EASY`, minimax depths; MQTT topic scheme in `services/transport/ws.service.ts`. Adjust the delta text if anything differs.
- [x] 2. README: tech-stack transport row → "MQTT over WebSocket"; clone URL → `https://github.com/maosuarez/UltimateTicTacToe.git` and `cd UltimateTicTacToe`. Same fix in `CONTRIBUTING.md`.
- [x] 3. `AGENTS.md` service-agent row and `openspec/config.yaml` context: replace Azure WebPubSub with MQTT over WebSocket.
- [x] 4. CI step: fail if `README.md` contains `your-username`.
- [x] 5. `openspec validate fix-documentation-drift`; run the acceptance greps.

## Workflow follow-up

- The delta is already synced to `openspec/specs/` (the acceptance greps check it).
- `/opsx:sync` then `/opsx:archive`.
