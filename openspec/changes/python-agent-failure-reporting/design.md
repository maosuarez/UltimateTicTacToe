# Design

## D1. Protocol channel

Inside the wrapper, before loading user code:

```python
proto = os.fdopen(os.dup(1), "w", buffering=1)
sys.stdout = sys.stderr
```

Responses are written only to `proto`. Rust keeps reading the child's stdout unchanged. This works on Windows, macOS and Linux without extra pipes.

## D2. Timeout semantics

Alternatives considered:

| Option | Pros | Cons |
|---|---|---|
| **Terminate session, agent forfeits (chosen)** | Simple, honest, matches competitive practice, no hidden state loss | Stricter than the current doc |
| Respawn and re-`mount()` silently | Game continues | Agent loses instance state without knowing; behaviour differs from what the user wrote |
| Keep process, ignore late answer | Game continues with state | Requires request ids and draining stale lines; a hung `act()` still blocks the next turn |

The session is marked `Terminated { reason, stderr_tail }`. The registry keeps the entry so later calls answer `sessionTerminated` (with the original cause) until `end_python_agent_session` removes it.

## D3. Error DTO

```rust
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PythonAgentError { kind: PythonAgentErrorKind, message: String, stderr_tail: Option<String> }
```

Mirrored in `agent.types.ts` as a discriminated union on `kind`. A fixture `test-vectors/ipc/python_agent_error.json` pins the shape.

## D4. stderr buffer

A thread per session reads stderr into an `Arc<Mutex<VecDeque<u8>>>` capped at 64 KiB. The thread ends on EOF when the process exits. No disk writes.

## Impact on persistence and UI performance

None on persistence. The extra thread per session is idle-blocked on I/O.
