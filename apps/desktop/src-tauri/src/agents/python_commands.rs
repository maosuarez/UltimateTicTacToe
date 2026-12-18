use std::collections::HashMap;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use tauri::State;
use uuid::Uuid;

use super::commands::run_blocking;
use super::executor::{
    AgentMove, AgentProcess, AgentSession, GameStatePayload, KillHandle, PythonAgentError,
    PythonAgentErrorKind, PythonMoveRequest,
};
use super::loader::PythonAgentInfo;

// ─── Registry ─────────────────────────────────────────────────────────────────

/// Application-wide registry of active Python agent subprocesses.
/// Stored in Tauri's managed state. Clones share the same sessions, so a command
/// can move one into a worker thread.
///
/// The map lock is only held to look up, insert or remove a session. Waiting for
/// an agent happens under the lock of that session alone.
#[derive(Clone, Default)]
pub struct PythonAgentRegistry {
    sessions: Arc<Mutex<HashMap<String, Arc<SessionEntry>>>>,
}

struct SessionEntry {
    /// Outside the session lock, so a busy session can be ended.
    kill: KillHandle,
    session: Mutex<AgentSession>,
}

impl PythonAgentRegistry {
    pub fn new() -> Self {
        Self::default()
    }

    fn sessions(&self) -> MutexGuard<'_, HashMap<String, Arc<SessionEntry>>> {
        self.sessions.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn start(&self, agent_path: &str) -> Result<String, PythonAgentError> {
        let process = AgentProcess::spawn(agent_path)?;
        let entry = SessionEntry {
            kill: process.kill_handle(),
            session: Mutex::new(AgentSession::Running(process)),
        };
        let session_id = Uuid::new_v4().to_string();
        self.sessions().insert(session_id.clone(), Arc::new(entry));
        Ok(session_id)
    }

    fn request_move(
        &self,
        session_id: &str,
        game_state: &GameStatePayload,
        timeout: Duration,
    ) -> Result<AgentMove, PythonAgentError> {
        let entry = self.sessions().get(session_id).cloned().ok_or_else(|| {
            PythonAgentError::new(
                PythonAgentErrorKind::SessionTerminated,
                format!("session not found: {session_id}"),
            )
        })?;
        let mut session = entry.session.lock().unwrap_or_else(PoisonError::into_inner);
        session.request_move(game_state, timeout)
    }

    /// Kills the agent, even in the middle of a move. Dropping the last reference
    /// to the entry reaps the process.
    fn end(&self, session_id: &str) {
        let removed = self.sessions().remove(session_id);
        if let Some(entry) = removed {
            entry.kill.end();
        }
    }
}

// ─── Commands ─────────────────────────────────────────────────────────────────

/// Hard limit for one move of a Python agent.
const MOVE_LIMIT: Duration = Duration::from_secs(5);

/// Returns all `.py` files found in `~/.tricki/agents/`.
/// Creates the directory if it does not exist.
#[tauri::command]
pub fn list_python_agents() -> Result<Vec<PythonAgentInfo>, String> {
    super::loader::list_agents()
}

/// Copies the bundled agent template to `~/.tricki/agents/agent-template.py`.
/// Returns the absolute path to the written file.
#[tauri::command]
pub fn copy_agent_template() -> Result<String, String> {
    super::loader::copy_template()
}

/// Spawns a Python agent subprocess for the file at `agent_path`.
/// Returns an opaque session ID to be used in subsequent calls.
#[tauri::command]
pub async fn start_python_agent_session(
    agent_path: String,
    registry: State<'_, PythonAgentRegistry>,
) -> Result<String, PythonAgentError> {
    let registry = registry.inner().clone();
    run_blocking(move || registry.start(&agent_path))
        .await
        .map_err(|e| PythonAgentError::new(PythonAgentErrorKind::SpawnFailed, e))?
}

/// Sends `game_state` to the Python agent identified by `session_id`.
/// Enforces a hard 5-second timeout. A timeout or crash ends the session: later
/// calls fail with `sessionTerminated` until `end_python_agent_session`.
#[tauri::command]
pub async fn python_agent_make_move(
    session_id: String,
    game_state: PythonMoveRequest,
    registry: State<'_, PythonAgentRegistry>,
) -> Result<AgentMove, PythonAgentError> {
    let registry = registry.inner().clone();
    run_blocking(move || registry.request_move(&session_id, &game_state.into(), MOVE_LIMIT))
        .await
        .map_err(|e| PythonAgentError::new(PythonAgentErrorKind::Crashed, e))?
}

/// Returns the absolute path to `~/.tricki/agents/` as a string.
#[tauri::command]
pub fn get_agents_dir_path() -> Result<String, String> {
    super::loader::get_agents_dir_path()
}

/// Opens `~/.tricki/agents/` in the OS file manager.
#[tauri::command]
pub fn open_agents_folder() -> Result<(), String> {
    let dir = super::loader::get_agents_dir_path()?;

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(&dir)
            .spawn()
            .map_err(|e| format!("failed to open folder: {e}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&dir)
            .spawn()
            .map_err(|e| format!("failed to open folder: {e}"))?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&dir)
            .spawn()
            .map_err(|e| format!("failed to open folder: {e}"))?;
    }

    Ok(())
}

/// Copies a `.py` file from `source_path` into `~/.tricki/agents/`.
/// Returns the metadata of the imported agent.
#[tauri::command]
pub fn import_python_agent(source_path: String) -> Result<PythonAgentInfo, String> {
    super::loader::import_agent(&source_path)
}

/// Writes the bundled agent template to `dest_path` chosen by the user.
/// Returns the absolute path written.
#[tauri::command]
pub fn save_agent_template(dest_path: String) -> Result<String, String> {
    super::loader::save_template_to(&dest_path)
}

/// Terminates the Python agent subprocess and removes the session.
#[tauri::command]
pub async fn end_python_agent_session(
    session_id: String,
    registry: State<'_, PythonAgentRegistry>,
) -> Result<(), PythonAgentError> {
    let registry = registry.inner().clone();
    run_blocking(move || registry.end(&session_id))
        .await
        .map_err(|e| PythonAgentError::new(PythonAgentErrorKind::SessionTerminated, e))
}

// ─── Tests ────────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use std::time::Instant;

    use super::*;

    fn opening() -> GameStatePayload {
        GameStatePayload {
            board: vec![vec![0; 9]; 9],
            active_subboard: None,
            player: 1,
            valid_moves: vec![[0, 0], [0, 1]],
        }
    }

    /// Starts `sleeps.py` and requests a move from it on another thread.
    /// Returns None when python3 is not available.
    fn busy_session(
        registry: &PythonAgentRegistry,
    ) -> Option<(String, std::thread::JoinHandle<Result<AgentMove, PythonAgentError>>)> {
        if std::process::Command::new("python3").arg("--version").output().is_err() {
            eprintln!("skipped: python3 is not available");
            return None;
        }
        let id = registry.start(&fixture("sleeps.py")).unwrap();
        let (shared, session_id) = (registry.clone(), id.clone());
        let pending =
            std::thread::spawn(move || shared.request_move(&session_id, &opening(), MOVE_LIMIT));
        // The session stays locked for as long as the request is in progress.
        let entry = registry.sessions().get(&id).cloned().unwrap();
        while entry.session.try_lock().is_ok() {
            std::thread::sleep(Duration::from_millis(1));
        }
        Some((id, pending))
    }

    fn fixture(name: &str) -> String {
        format!("{}/tests/fixtures/agents/{name}", env!("CARGO_MANIFEST_DIR"))
    }

    #[test]
    fn a_sleeping_agent_does_not_delay_another_session() {
        let registry = PythonAgentRegistry::new();
        let Some((sleeping, pending)) = busy_session(&registry) else { return };

        let other = registry.start(&fixture("prints.py")).unwrap();
        registry.request_move(&other, &opening(), MOVE_LIMIT).unwrap();
        assert!(!pending.is_finished(), "the first agent must still be sleeping");

        registry.end(&sleeping);
        assert!(pending.join().unwrap().is_err());
    }

    #[test]
    fn ending_a_busy_session_is_prompt_and_fails_the_pending_move() {
        let registry = PythonAgentRegistry::new();
        let Some((id, pending)) = busy_session(&registry) else { return };

        let before = Instant::now();
        registry.end(&id);
        assert!(before.elapsed() < Duration::from_millis(100), "{:?}", before.elapsed());

        let err = pending.join().unwrap().unwrap_err();
        assert_eq!(err.kind, PythonAgentErrorKind::SessionTerminated);
        assert!(before.elapsed() < Duration::from_secs(1), "{:?}", before.elapsed());

        let err = registry.request_move(&id, &opening(), MOVE_LIMIT).unwrap_err();
        assert_eq!(err.kind, PythonAgentErrorKind::SessionTerminated);
    }
}
