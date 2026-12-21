use std::collections::HashMap;
use std::path::Path;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use tauri::{AppHandle, State};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use uuid::Uuid;

use super::commands::run_blocking;
use super::executor::{
    AgentMove, AgentProcess, AgentSession, GameStatePayload, KillHandle, PythonAgentError,
    PythonAgentErrorKind, PythonMoveRequest,
};
use super::loader::{self, FileOutcome, PythonAgentInfo};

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

    fn start(&self, agent_path: &Path) -> Result<String, PythonAgentError> {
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

/// Spawns the Python agent called `agent_name` (see `list_python_agents`), which
/// must be a file of `~/.tricki/agents/`.
/// Returns an opaque session ID to be used in subsequent calls.
#[tauri::command]
pub async fn start_python_agent_session(
    agent_name: String,
    registry: State<'_, PythonAgentRegistry>,
) -> Result<String, PythonAgentError> {
    let registry = registry.inner().clone();
    run_blocking(move || {
        let path = loader::resolve_agent(&agent_name)
            .map_err(|e| PythonAgentError::new(PythonAgentErrorKind::SpawnFailed, e))?;
        registry.start(&path)
    })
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

/// Texts of the "replace this agent?" dialog: title, question, confirm and cancel.
/// They live here, and not in the interface, so the page can only choose the language.
fn replace_prompt(language: &str, filename: &str) -> (&'static str, String, &'static str, &'static str) {
    if language == "es" {
        let question = format!("Ya existe un agente llamado {filename}. ¿Quieres reemplazarlo?");
        ("Reemplazar agente", question, "Reemplazar", "Cancelar")
    } else {
        let question = format!("An agent called {filename} already exists. Replace it?");
        ("Replace agent", question, "Replace", "Cancel")
    }
}

/// Copies a `.py` file picked by the user in a native dialog into
/// `~/.tricki/agents/`. Asks, in the interface language, before replacing an
/// agent with the same name.
#[tauri::command]
pub async fn import_python_agent(app: AppHandle, language: String) -> Result<FileOutcome, String> {
    run_blocking(move || {
        let picked = app.dialog().file().add_filter("Python", &["py"]).blocking_pick_file();
        let Some(source) = picked else { return Ok(FileOutcome::Cancelled) };
        let source = source.into_path().map_err(|e| e.to_string())?;
        loader::import_agent(&source, |filename| {
            let (title, question, confirm, cancel) = replace_prompt(&language, filename);
            app.dialog()
                .message(question)
                .title(title)
                .kind(MessageDialogKind::Warning)
                .buttons(MessageDialogButtons::OkCancelCustom(confirm.into(), cancel.into()))
                .blocking_show()
        })
    })
    .await?
}

/// Writes the bundled agent template to a path picked by the user in a native dialog.
#[tauri::command]
pub async fn save_agent_template(app: AppHandle) -> Result<FileOutcome, String> {
    run_blocking(move || {
        let picked = app
            .dialog()
            .file()
            .set_file_name("agent-template.py")
            .add_filter("Python", &["py"])
            .blocking_save_file();
        let Some(dest) = picked else { return Ok(FileOutcome::Cancelled) };
        loader::save_template_to(&dest.into_path().map_err(|e| e.to_string())?)
    })
    .await?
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
    use std::path::PathBuf;
    use std::time::Instant;

    use super::*;

    #[test]
    fn replace_prompt_follows_the_language_and_falls_back_to_english() {
        let (title, question, confirm, cancel) = replace_prompt("es", "bot.py");
        assert_eq!((title, confirm, cancel), ("Reemplazar agente", "Reemplazar", "Cancelar"));
        assert!(question.contains("bot.py"));
        assert_eq!(replace_prompt("en", "bot.py").0, "Replace agent");
        assert_eq!(replace_prompt("fr", "bot.py").0, "Replace agent");
    }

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

    fn fixture(name: &str) -> PathBuf {
        Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/agents").join(name)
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
