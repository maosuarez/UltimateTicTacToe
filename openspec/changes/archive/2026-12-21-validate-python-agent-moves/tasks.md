# Tasks

- [x] 1. Replace `as i8` with checked conversion and a `0..=8` range check in `parse_agent_response`; reject non-integer JSON values. Unit tests for `300`, `-1`, `9`, `1.5`, `"1"`, `true`.
- [x] 2. Pass the request's `valid_moves` into the response validation; return `invalidResponse("illegal move [r, c]")` when absent. Unit tests for legal and illegal answers.
- [x] 3. Keep the session alive after `invalidResponse` (assert in a test that the next legal answer succeeds).
- [x] 4. `cargo test` and `cargo check`.

## Workflow follow-up

- `/opsx:sync` then `/opsx:archive`.
