use std::time::Duration;

use serde::Serialize;
use tauri::State;

use crate::game::types::{GameState, Move};

use super::contract::AgentMeta;
use super::custom_model::{self, CustomModelAgent};
use super::registry::AgentRegistry;

// ─── Tauri IPC commands ───────────────────────────────────────────────────────
//
// These functions are the stable public contract between React and the
// agent engine. Their signatures MUST NOT change — only implementations evolve.

/// Runs blocking agent work on a worker thread. Tauri runs non-async commands on
/// the main thread, where computing a move would freeze the window.
pub(super) async fn run_blocking<T: Send + 'static>(
    work: impl FnOnce() -> T + Send + 'static,
) -> Result<T, String> {
    tokio::task::spawn_blocking(work)
        .await
        .map_err(|e| format!("agent worker failed: {e}"))
}

/// Returns the metadata of all available agents.
#[tauri::command]
pub fn list_agents(registry: State<'_, AgentRegistry>) -> Vec<AgentMeta> {
    registry.list_agents()
}

/// Creates an agent session for `agent_id`. Returns an opaque session ID.
#[tauri::command]
pub fn start_agent_session(
    agent_id: String,
    registry: State<'_, AgentRegistry>,
) -> Result<String, String> {
    registry
        .start_session(&agent_id)
        .map_err(|e| e.to_string())
}

/// Asks the agent for `session_id` to pick a move for `game_state`.
/// `deadline_ms` is a soft budget — the engine enforces a hard timeout on top.
#[tauri::command]
pub async fn request_move(
    session_id: String,
    game_state: GameState,
    deadline_ms: Option<u64>,
    registry: State<'_, AgentRegistry>,
) -> Result<Move, String> {
    let deadline = Duration::from_millis(deadline_ms.unwrap_or(2_000));
    let registry = registry.inner().clone();
    run_blocking(move || registry.request_move(&session_id, &game_state, deadline))
        .await?
        .map_err(|e| e.to_string())
}

/// Ends the session and frees the agent's resources.
#[tauri::command]
pub async fn stop_agent_session(
    session_id: String,
    registry: State<'_, AgentRegistry>,
) -> Result<(), String> {
    let registry = registry.inner().clone();
    run_blocking(move || registry.stop_session(&session_id)).await
}

/// Creates a session for a custom model from raw IR JSON, without saving it.
/// The IR is parsed and validated; unsigned IR is accepted (test-play).
/// The returned session ID works with `request_move` / `stop_agent_session`
/// exactly like one from `start_agent_session`.
///
/// Note: Tauri exposes the argument to JS as `irJson`.
#[tauri::command]
pub async fn start_custom_model_session(
    ir_json: String,
    registry: State<'_, AgentRegistry>,
) -> Result<String, String> {
    let registry = registry.inner().clone();
    run_blocking(move || {
        let agent = CustomModelAgent::from_json(&ir_json).map_err(|e| e.to_string())?;
        registry
            .start_session_with_agent(Box::new(agent))
            .map_err(|e| e.to_string())
    })
    .await?
}

/// What `execute_ast_turn` returns: the move, and whether the safety time limit
/// cut its search (replaying the game may then give a different move).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AstTurn {
    #[serde(flatten)]
    pub mv: Move,
    pub timed_out: bool,
}

/// Evaluates `ir_json` once against `game_state` and returns the chosen move.
/// Stateless: no session is created, so nothing needs stopping. Used by the
/// AI Laboratory's "Test Brain" mini-match, which re-parses and re-evaluates
/// the model on every turn rather than holding a session open.
///
/// Runs the same single-move path `CustomModelAgent::next_move` uses
/// (`custom_model::choose_move`), so the legality and fallback guarantees
/// (never panics, never returns an illegal move, cooperative deadline, depth
/// cap, random-legal-move fallback) are identical between this command and a
/// registered custom-model session.
///
/// `seed` is the seed of the game: with it, the move is the one a tournament
/// game with that seed plays in this position. A random one is used if omitted.
///
/// Note: Tauri exposes the arguments to JS as `irJson`, `gameState`, `deadlineMs`, `seed`.
#[tauri::command]
pub async fn execute_ast_turn(
    ir_json: String,
    game_state: GameState,
    deadline_ms: Option<u64>,
    seed: Option<u64>,
) -> Result<AstTurn, String> {
    run_blocking(move || {
        let model = custom_model::parse_ir(&ir_json).map_err(|e| e.to_string())?;
        let deadline = Duration::from_millis(deadline_ms.unwrap_or(2_000));
        let seed = seed.unwrap_or_else(custom_model::random_seed);
        custom_model::choose_move(&model, seed, &game_state, deadline, None)
            .map(|choice| AstTurn { mv: choice.mv, timed_out: choice.timed_out })
            .map_err(|e| e.to_string())
    })
    .await?
}
