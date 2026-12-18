# Proposal

> Priority: **P0 — security / honesty**. Source: technical evaluation 2026-12-18, finding #2 (sandbox claim) and #11 (docs promise isolation). Order: 8 of 14. Depends on: `restrict-python-agent-paths`.

## Why

`docs/agent-interface.md` states: "El agente se ejecuta en un subprocess aislado — no tiene acceso a la red ni a archivos del juego", and the `desktop-native` spec says Rust "spawns an isolated Python subprocess". In reality `AgentProcess::spawn` runs a plain `Command::new("python3")` with the full permissions of the user: network, filesystem and process access. Users are told they are safe when they are not, and any future plan to **share** Python agents would mean running untrusted code on other users' machines.

Real cross-platform sandboxing (seccomp/landlock on Linux, AppContainer on Windows, sandbox-exec on macOS) is a large, separate project. The honest, immediate fix is to state the real trust model and enforce it in the product.

## What Changes

- Correct the `desktop-native` requirement and `docs/agent-interface.md`: Python agents run **unsandboxed with the user's permissions**; only run code you wrote or trust.
- Python agents are **local-only**: the product SHALL NOT upload, download, share or auto-run Python agent code. (Shared models remain the signed IR / future weights formats, never code.)
- Show a one-time trust warning before the first Python agent session (persisted acknowledgement), and on every import of a file from outside `~/.tricki/agents/`.
- Reword the `torch/tensorflow` rule in the docs as a performance recommendation (5 s budget, startup time), not a security property.

## Non-goals

- Implementing an OS sandbox (could be proposed later as `sandbox-python-agents`).
- Model sharing via weights/ONNX (RL pivot — separate proposal).

## Acceptance Criteria

- No document or spec in the repo claims the Python agent is isolated/sandboxed (`grep -rin "aislad\|isolated\|sandbox" docs openspec/specs` only returns statements consistent with the new model).
- First Python session shows the warning; accepting persists; declining starts nothing.
- No code path uploads or downloads `.py` agent files (verified by review of services).

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `desktop-native`: "Python Agent Subprocess Execution" states the real trust model and adds local-only + consent.

## Open question for the product owner

- Is "local-only, unsandboxed, with consent" acceptable for the next release, or must a real sandbox block the release? This change assumes the former.

## Impact

- `openspec/specs/desktop-native/spec.md`, `docs/agent-interface.md`, README agent section if any
- Desktop UI: trust warning dialog (Settings/Game agent selection), persisted flag in Tauri store
- i18n keys
