use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::io::{BufRead, BufReader, Read, Write};
use std::path::Path;
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::mpsc::{self, Receiver, Sender};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};
use thiserror::Error;

/// How much of the agent's stderr is kept for error reports.
const STDERR_TAIL_BYTES: usize = 64 * 1024;

// ─── Wrapper script ───────────────────────────────────────────────────────────

/// Python wrapper embedded in the binary.
/// Written to a temp file once per session; loads and drives the user's agent.
///
/// The protocol uses a private duplicate of stdout; fd 1 and `sys.stdout` then
/// point at stderr, so a `print()` in user code cannot corrupt a response.
/// Exceptions are answered as `{"error", "traceback"}` and keep the process alive.
const WRAPPER_SCRIPT: &str = r#"import sys, json, importlib.util, os, traceback

proto = os.fdopen(os.dup(1), "w", buffering=1)
os.dup2(2, 1)
sys.stdout = sys.stderr

def describe(exc):
    return {"error": f"{type(exc).__name__}: {exc}", "traceback": traceback.format_exc()}

def load_agent(path):
    spec = importlib.util.spec_from_file_location("agent", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    agent = mod.Agent()
    agent.mount()
    return agent

agent = None
startup_error = None
try:
    agent = load_agent(sys.argv[1])
except Exception as exc:
    startup_error = describe(exc)

for line in sys.stdin:
    line = line.strip()
    if not line:
        continue
    if startup_error is not None:
        answer = json.dumps(startup_error)
    else:
        try:
            answer = json.dumps({"move": list(agent.act(json.loads(line)))})
        except Exception as exc:
            answer = json.dumps(describe(exc))
    proto.write(answer + "\n")
    proto.flush()
"#;

// ─── Types ────────────────────────────────────────────────────────────────────

/// `gameState` argument of `python_agent_make_move` as the frontend sends it
/// (camelCase). Tauri only renames top-level arguments, never nested fields.
/// Pinned by `test-vectors/ipc/python_agent_make_move.args.json`.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PythonMoveRequest {
    pub board: Vec<Vec<i8>>,
    pub active_subboard: Option<[i8; 2]>,
    /// 1 = X, -1 = O
    pub player: i8,
    pub valid_moves: Vec<[i8; 2]>,
}

impl From<PythonMoveRequest> for GameStatePayload {
    fn from(req: PythonMoveRequest) -> Self {
        Self {
            board: req.board,
            active_subboard: req.active_subboard,
            player: req.player,
            valid_moves: req.valid_moves,
        }
    }
}

/// Game state payload sent to the Python agent over stdin: the snake_case wire
/// format documented in `docs/agent-interface.md`.
#[derive(Debug, Clone, Serialize)]
pub struct GameStatePayload {
    pub board: Vec<Vec<i8>>,
    pub active_subboard: Option<[i8; 2]>,
    /// 1 = X, -1 = O
    pub player: i8,
    pub valid_moves: Vec<[i8; 2]>,
}

/// Move returned by the Python agent, as sent to the frontend (camelCase).
/// Pinned by `test-vectors/ipc/python_agent_make_move.result.json`.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentMove {
    pub macro_row: i8,
    pub macro_col: i8,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum PythonAgentErrorKind {
    /// No answer within the move limit. Ends the session.
    Timeout,
    /// The process exited. Ends the session.
    Crashed,
    /// User code raised; the process is still alive.
    AgentException,
    /// The answer is not a usable move; the process is still alive.
    InvalidResponse,
    /// The session already ended (or never existed).
    SessionTerminated,
    SpawnFailed,
}

/// Failure of a Python agent session, as sent to the frontend.
/// Pinned by `test-vectors/ipc/python_agent_error.json`.
#[derive(Debug, Clone, Error, Serialize)]
#[error("{message}")]
#[serde(rename_all = "camelCase")]
pub struct PythonAgentError {
    pub kind: PythonAgentErrorKind,
    pub message: String,
    /// Last output of the agent (stderr and `print()`), plus the traceback.
    pub stderr_tail: Option<String>,
}

impl PythonAgentError {
    pub fn new(kind: PythonAgentErrorKind, message: impl Into<String>) -> Self {
        Self { kind, message: message.into(), stderr_tail: None }
    }

    fn spawn_failed(message: String) -> Self {
        Self::new(PythonAgentErrorKind::SpawnFailed, message)
    }

    /// Whether the process is gone, so the session cannot be used again.
    fn is_fatal(&self) -> bool {
        matches!(
            self.kind,
            PythonAgentErrorKind::Timeout
                | PythonAgentErrorKind::Crashed
                | PythonAgentErrorKind::SessionTerminated
        )
    }
}

// ─── Session ──────────────────────────────────────────────────────────────────

/// A session in `PythonAgentRegistry`. Once the process is gone the entry stays,
/// so later calls report the original cause instead of writing to a dead pipe.
pub enum AgentSession {
    Running(AgentProcess),
    Terminated(PythonAgentError),
}

impl AgentSession {
    pub fn request_move(
        &mut self,
        game_state: &GameStatePayload,
        timeout: Duration,
    ) -> Result<AgentMove, PythonAgentError> {
        match self {
            Self::Terminated(cause) => Err(PythonAgentError {
                kind: PythonAgentErrorKind::SessionTerminated,
                message: format!("agent session already ended: {}", cause.message),
                stderr_tail: cause.stderr_tail.clone(),
            }),
            Self::Running(process) => {
                let result = process.request_move(game_state, timeout);
                if let Err(e) = &result {
                    if e.is_fatal() {
                        // Drops the process, which kills and reaps it.
                        *self = Self::Terminated(e.clone());
                    }
                }
                result
            }
        }
    }
}

// ─── Process ──────────────────────────────────────────────────────────────────

/// What a pending move request can be woken up by.
enum AgentEvent {
    Line(String),
    /// The process closed its stdout.
    Closed,
    /// The session was ended from outside (`KillHandle`).
    Ended,
}

/// Ends a process without access to its `AgentProcess`, which is locked while a
/// move is in progress.
pub struct KillHandle {
    child: Arc<Mutex<Child>>,
    events: Sender<AgentEvent>,
}

impl KillHandle {
    /// Never blocks on the agent. A pending request fails with `sessionTerminated`.
    pub fn end(&self) {
        // Sent before the kill, so it is seen before the resulting `Closed`.
        let _ = self.events.send(AgentEvent::Ended);
        let _ = lock(&self.child).kill();
    }
}

/// A running Python agent process.
pub struct AgentProcess {
    /// Only locked for instants, never while waiting for the agent.
    child: Arc<Mutex<Child>>,
    stdin: ChildStdin,
    events: Receiver<AgentEvent>,
    events_tx: Sender<AgentEvent>,
    stderr: StderrTail,
    /// Keeps the temp wrapper script alive for the lifetime of the process.
    _wrapper_file: tempfile::NamedTempFile,
}

impl AgentProcess {
    /// Spawns the Python wrapper for the agent at `agent_path`.
    pub fn spawn(agent_path: &Path) -> Result<Self, PythonAgentError> {
        // Write wrapper script to a temp file.
        let mut wrapper_file = tempfile::Builder::new()
            .prefix("tricki_agent_wrapper_")
            .suffix(".py")
            .tempfile()
            .map_err(|e| PythonAgentError::spawn_failed(format!("tempfile: {e}")))?;

        wrapper_file
            .write_all(WRAPPER_SCRIPT.as_bytes())
            .map_err(|e| PythonAgentError::spawn_failed(format!("write wrapper: {e}")))?;

        // Prefer `python3`; fall back to `python`.
        let python = if which_python("python3") { "python3" } else { "python" };

        let mut child = Command::new(python)
            .arg(wrapper_file.path())
            .arg(agent_path)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(|e| PythonAgentError::spawn_failed(format!("could not start {python}: {e}")))?;

        let (Some(stdin), Some(stdout), Some(stderr)) =
            (child.stdin.take(), child.stdout.take(), child.stderr.take())
        else {
            return Err(PythonAgentError::spawn_failed("process pipes are not available".into()));
        };

        let (events_tx, events) = mpsc::channel();
        let tx = events_tx.clone();
        std::thread::spawn(move || {
            for line in BufReader::new(stdout).lines() {
                let Ok(line) = line else { break };
                if tx.send(AgentEvent::Line(line)).is_err() {
                    return;
                }
            }
            let _ = tx.send(AgentEvent::Closed);
        });

        Ok(Self {
            child: Arc::new(Mutex::new(child)),
            stdin,
            events,
            events_tx,
            stderr: StderrTail::capture(stderr),
            _wrapper_file: wrapper_file,
        })
    }

    pub fn kill_handle(&self) -> KillHandle {
        KillHandle { child: Arc::clone(&self.child), events: self.events_tx.clone() }
    }

    /// Sends `game_state` to the Python agent and waits up to `timeout` for a move.
    fn request_move(
        &mut self,
        game_state: &GameStatePayload,
        timeout: Duration,
    ) -> Result<AgentMove, PythonAgentError> {
        let payload = serde_json::to_string(game_state).map_err(|e| {
            PythonAgentError::new(PythonAgentErrorKind::InvalidResponse, format!("encode game state: {e}"))
        })?;
        // The write only fails when the process has closed its stdin.
        if writeln!(self.stdin, "{payload}").is_err() {
            return Err(self.crashed());
        }

        match self.events.recv_timeout(timeout) {
            Ok(AgentEvent::Line(raw)) => parse_agent_response(&raw, &game_state.valid_moves).map_err(|mut e| {
                let output = [self.stderr.text(), e.stderr_tail.take()];
                let output: Vec<String> = output.into_iter().flatten().collect();
                e.stderr_tail = (!output.is_empty()).then(|| output.join("\n"));
                e
            }),
            Ok(AgentEvent::Closed) => Err(self.crashed()),
            Ok(AgentEvent::Ended) => Err(session_ended()),
            // `events_tx` keeps the channel open, so this is always a timeout.
            Err(_) => {
                self.terminate();
                self.stderr.wait_for_eof();
                Err(PythonAgentError {
                    kind: PythonAgentErrorKind::Timeout,
                    message: format!("agent did not respond within {} s", timeout.as_secs_f32()),
                    stderr_tail: self.stderr.text(),
                })
            }
        }
    }

    fn crashed(&mut self) -> PythonAgentError {
        if self.events.try_iter().any(|e| matches!(e, AgentEvent::Ended)) {
            return session_ended();
        }
        // stdout closes just before the process exits; give it a moment so the
        // real exit status is reported instead of our own kill signal.
        let deadline = Instant::now() + Duration::from_millis(500);
        let mut status = None;
        while status.is_none() && Instant::now() < deadline {
            status = lock(&self.child).try_wait().ok().flatten();
            std::thread::sleep(Duration::from_millis(5));
        }
        self.terminate();
        self.stderr.wait_for_eof();
        PythonAgentError {
            kind: PythonAgentErrorKind::Crashed,
            message: match status {
                Some(s) => format!("agent process exited ({s})"),
                None => "agent process closed its output".into(),
            },
            stderr_tail: self.stderr.text(),
        }
    }

    /// Kills the child process and reaps it.
    pub fn terminate(&mut self) {
        let mut child = lock(&self.child);
        let _ = child.kill();
        let _ = child.wait();
    }
}

impl Drop for AgentProcess {
    fn drop(&mut self) {
        self.terminate();
    }
}

/// Last `STDERR_TAIL_BYTES` of a process's stderr, drained by a thread so the
/// agent never blocks on a full pipe.
struct StderrTail {
    buffer: Arc<Mutex<VecDeque<u8>>>,
    reader: JoinHandle<()>,
}

impl StderrTail {
    fn capture(mut stderr: impl Read + Send + 'static) -> Self {
        let buffer = Arc::new(Mutex::new(VecDeque::new()));
        let shared = Arc::clone(&buffer);
        let reader = std::thread::spawn(move || {
            let mut chunk = [0u8; 4096];
            while let Ok(n) = stderr.read(&mut chunk) {
                if n == 0 {
                    break;
                }
                let mut buf = lock(&shared);
                buf.extend(&chunk[..n]);
                let excess = buf.len().saturating_sub(STDERR_TAIL_BYTES);
                buf.drain(..excess);
            }
        });
        Self { buffer, reader }
    }

    /// Waits for the remaining output of a dead process. Bounded, because a
    /// subprocess started by the agent can keep the pipe open.
    fn wait_for_eof(&self) {
        let deadline = Instant::now() + Duration::from_millis(500);
        while !self.reader.is_finished() && Instant::now() < deadline {
            std::thread::sleep(Duration::from_millis(5));
        }
    }

    fn text(&self) -> Option<String> {
        let mut buf = lock(&self.buffer);
        let text = String::from_utf8_lossy(buf.make_contiguous()).trim().to_string();
        (!text.is_empty()).then_some(text)
    }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

fn session_ended() -> PythonAgentError {
    PythonAgentError::new(PythonAgentErrorKind::SessionTerminated, "the agent session was ended")
}

fn which_python(name: &str) -> bool {
    Command::new(name).arg("--version").output().is_ok()
}

/// Parses the agent's answer and checks it against the legal moves it was sent.
fn parse_agent_response(raw: &str, valid_moves: &[[i8; 2]]) -> Result<AgentMove, PythonAgentError> {
    #[derive(Deserialize)]
    struct RawResponse {
        #[serde(rename = "move")]
        mv: Option<Vec<serde_json::Value>>,
        error: Option<String>,
        traceback: Option<String>,
    }
    let invalid = |msg: String| PythonAgentError::new(PythonAgentErrorKind::InvalidResponse, msg);

    let parsed: RawResponse =
        serde_json::from_str(raw).map_err(|e| invalid(format!("JSON parse: {e} (got: {raw:?})")))?;

    if let Some(message) = parsed.error {
        return Err(PythonAgentError {
            kind: PythonAgentErrorKind::AgentException,
            message,
            stderr_tail: parsed.traceback,
        });
    }

    let mv = parsed.mv.ok_or_else(|| invalid(format!("response has no move (got: {raw:?})")))?;
    if mv.len() != 2 {
        return Err(invalid(format!("expected 2-element move array, got {} element(s)", mv.len())));
    }

    let coordinate = |value: &serde_json::Value| {
        value
            .as_i64()
            .and_then(|n| i8::try_from(n).ok())
            .filter(|n| (0..=8).contains(n))
            .ok_or_else(|| invalid(format!("move coordinate {value} is not an integer from 0 to 8")))
    };
    let (row, col) = (coordinate(&mv[0])?, coordinate(&mv[1])?);
    if !valid_moves.contains(&[row, col]) {
        return Err(invalid(format!("illegal move [{row}, {col}]")));
    }

    Ok(AgentMove { macro_row: row, macro_col: col })
}

// ─── Tests ────────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    /// Opening position: empty board, free choice, X to play.
    fn initial_request() -> PythonMoveRequest {
        PythonMoveRequest {
            board: vec![vec![0; 9]; 9],
            active_subboard: None,
            player: 1,
            valid_moves: (0..9).flat_map(|r| (0..9).map(move |c| [r, c])).collect(),
        }
    }

    #[test]
    fn wire_payload_uses_the_documented_snake_case_keys() {
        let mut req = initial_request();
        req.active_subboard = Some([1, 2]);
        req.valid_moves = vec![[3, 6], [4, 7]];

        let wire = serde_json::to_value(GameStatePayload::from(req)).unwrap();

        let mut keys: Vec<_> = wire.as_object().unwrap().keys().cloned().collect();
        keys.sort();
        assert_eq!(keys, ["active_subboard", "board", "player", "valid_moves"]);
        assert_eq!(wire["active_subboard"], serde_json::json!([1, 2]));
        assert_eq!(wire["valid_moves"], serde_json::json!([[3, 6], [4, 7]]));
    }

    #[test]
    fn error_line_parses_as_agent_exception() {
        let err = parse_agent_response(r#"{"error": "ValueError: boom", "traceback": "Traceback: x"}"#, &[]).unwrap_err();
        assert_eq!(err.kind, PythonAgentErrorKind::AgentException);
        assert_eq!(err.message, "ValueError: boom");
        assert_eq!(err.stderr_tail.as_deref(), Some("Traceback: x"));
    }

    #[test]
    fn out_of_range_and_non_integer_coordinates_are_rejected() {
        // 300 and -200 used to wrap into plausible coordinates with `as i8`.
        for value in ["300", "-200", "-1", "9", "1.5", "\"1\"", "true", "null"] {
            for raw in [format!(r#"{{"move": [{value}, 0]}}"#), format!(r#"{{"move": [0, {value}]}}"#)] {
                let err = parse_agent_response(&raw, &opening().valid_moves).unwrap_err();
                assert_eq!(err.kind, PythonAgentErrorKind::InvalidResponse, "{raw}");
                assert!(err.message.contains(value), "{raw}: {err}");
            }
        }
    }

    #[test]
    fn only_moves_from_the_request_are_accepted() {
        let valid = [[3, 6], [4, 7]];
        let mv = parse_agent_response(r#"{"move": [4, 7]}"#, &valid).unwrap();
        assert_eq!(mv, AgentMove { macro_row: 4, macro_col: 7 });

        let err = parse_agent_response(r#"{"move": [0, 0]}"#, &valid).unwrap_err();
        assert_eq!(err.kind, PythonAgentErrorKind::InvalidResponse);
        assert_eq!(err.message, "illegal move [0, 0]");
    }

    #[test]
    fn stderr_tail_keeps_only_the_last_bytes() {
        let mut input = vec![b'a'; STDERR_TAIL_BYTES];
        input.extend(b"END");
        let tail = StderrTail::capture(std::io::Cursor::new(input));
        tail.wait_for_eof();
        let text = tail.text().unwrap();
        assert_eq!(text.len(), STDERR_TAIL_BYTES);
        assert!(text.ends_with("aEND"));
    }

    // ─── Real processes (skipped without python3) ─────────────────────────────

    const MOVE_LIMIT: Duration = Duration::from_secs(5);

    fn start(path: &str) -> Option<AgentSession> {
        if !which_python("python3") {
            eprintln!("skipped: python3 is not available");
            return None;
        }
        let path = format!("{}/{path}", env!("CARGO_MANIFEST_DIR"));
        Some(AgentSession::Running(AgentProcess::spawn(Path::new(&path)).unwrap()))
    }

    fn opening() -> GameStatePayload {
        initial_request().into()
    }

    #[test]
    fn bundled_template_agent_answers_a_legal_move() {
        let Some(mut agent) = start("../../../docs/agent-template.py") else { return };
        let mv = agent.request_move(&opening(), MOVE_LIMIT).unwrap();
        assert!(opening().valid_moves.contains(&[mv.macro_row, mv.macro_col]), "{mv:?}");
    }

    #[test]
    fn exception_in_act_is_reported_and_the_agent_survives() {
        let Some(mut agent) = start("tests/fixtures/agents/raises.py") else { return };

        let err = agent.request_move(&opening(), MOVE_LIMIT).unwrap_err();
        assert_eq!(err.kind, PythonAgentErrorKind::AgentException);
        assert!(err.message.contains("ValueError: boom"), "{err:?}");
        assert!(err.stderr_tail.unwrap().contains("Traceback"));

        // raises.py only fails on its first turn.
        assert!(agent.request_move(&opening(), MOVE_LIMIT).is_ok());
    }

    #[test]
    fn invalid_response_keeps_the_session_alive() {
        let Some(mut agent) = start("tests/fixtures/agents/out_of_range_once.py") else { return };
        let err = agent.request_move(&opening(), MOVE_LIMIT).unwrap_err();
        assert_eq!(err.kind, PythonAgentErrorKind::InvalidResponse);
        assert!(agent.request_move(&opening(), MOVE_LIMIT).is_ok());
    }

    #[test]
    fn exception_in_mount_is_reported() {
        let Some(mut agent) = start("tests/fixtures/agents/raises_in_mount.py") else { return };
        let err = agent.request_move(&opening(), MOVE_LIMIT).unwrap_err();
        assert_eq!(err.kind, PythonAgentErrorKind::AgentException);
        assert!(err.message.contains("RuntimeError: no model"), "{err:?}");
    }

    #[test]
    fn print_in_user_code_goes_to_the_captured_stderr() {
        let Some(mut agent) = start("tests/fixtures/agents/prints.py") else { return };
        let mv = agent.request_move(&opening(), MOVE_LIMIT).unwrap();
        assert_eq!(mv, AgentMove { macro_row: 0, macro_col: 0 });

        let AgentSession::Running(process) = &mut agent else { panic!("session ended") };
        process.terminate();
        process.stderr.wait_for_eof();
        assert_eq!(process.stderr.text().as_deref(), Some("debug"));
    }

    #[test]
    fn timeout_ends_the_session() {
        let Some(mut agent) = start("tests/fixtures/agents/sleeps.py") else { return };
        let err = agent.request_move(&opening(), Duration::from_secs(1)).unwrap_err();
        assert_eq!(err.kind, PythonAgentErrorKind::Timeout);

        let before = Instant::now();
        let err = agent.request_move(&opening(), MOVE_LIMIT).unwrap_err();
        assert_eq!(err.kind, PythonAgentErrorKind::SessionTerminated);
        assert!(err.message.contains("did not respond"), "{err:?}");
        assert!(before.elapsed() < Duration::from_millis(500));
    }

    #[test]
    fn process_exit_is_a_crash_not_a_timeout() {
        let Some(mut agent) = start("tests/fixtures/agents/exits.py") else { return };
        let err = agent.request_move(&opening(), MOVE_LIMIT).unwrap_err();
        assert_eq!(err.kind, PythonAgentErrorKind::Crashed);
        assert!(err.message.contains('1'), "{err:?}");
        assert!(matches!(agent, AgentSession::Terminated(_)));
    }
}
