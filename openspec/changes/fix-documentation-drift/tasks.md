# Tasks

- [ ] 1. Confirm against code: tiers in `agents/registry.rs`, `SIMS_PER_MOVE_EASY`, minimax depths; MQTT topic scheme in `services/transport/ws.service.ts`. Adjust the delta text if anything differs.
- [ ] 2. README: tech-stack transport row → "MQTT over WebSocket"; clone URL → `https://github.com/maosuarez/UltimateTicTacToe.git` and `cd UltimateTicTacToe`.
- [ ] 3. `AGENTS.md` service-agent row and `openspec/config.yaml` context: replace Azure WebPubSub with MQTT over WebSocket.
- [ ] 4. CI step: fail if `README.md` contains `your-username`.
- [ ] 5. `openspec validate fix-documentation-drift`; run the acceptance greps.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
