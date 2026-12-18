use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use rand::Rng;

use super::contract::{Agent, AgentError, AgentMeta};
use super::flat_mc::FlatMcAgent;
use super::minimax::MinimaxAgent;

// ─── Session ID ───────────────────────────────────────────────────────────────

fn new_session_id() -> String {
    format!("s_{:016x}", rand::thread_rng().gen::<u64>())
}

// ─── Catalog ─────────────────────────────────────────────────────────────────

/// All built-in agents available to the frontend.
/// Phase 2 will extend this list with discovered subprocess agents.
fn builtin_catalog() -> Vec<AgentMeta> {
    vec![
        FlatMcAgent::easy().meta().clone(),
        MinimaxAgent::medium().meta().clone(),
        MinimaxAgent::hard().meta().clone(),
    ]
}

fn build_agent(id: &str) -> Result<Box<dyn Agent>, AgentError> {
    match id {
        "builtin.flat_mc.easy" => Ok(Box::new(FlatMcAgent::easy())),
        "builtin.minimax.medium" => Ok(Box::new(MinimaxAgent::medium())),
        "builtin.minimax.hard" => Ok(Box::new(MinimaxAgent::hard())),
        _ => Err(AgentError::Internal(format!("unknown agent id: {id}"))),
    }
}

// ─── Registry ────────────────────────────────────────────────────────────────

/// Application-wide state for agent sessions.
/// Stored in Tauri's managed state; lives for the duration of the process.
/// Clones share the same sessions, so a command can move one into a worker thread.
///
/// The map lock is only held to look up, insert or remove a session. Computing a
/// move happens under the lock of that session alone.
#[derive(Clone)]
pub struct AgentRegistry {
    sessions: Arc<Mutex<HashMap<String, SharedAgent>>>,
}

type SharedAgent = Arc<Mutex<Box<dyn Agent>>>;

impl AgentRegistry {
    pub fn new() -> Self {
        Self {
            sessions: Arc::default(),
        }
    }

    pub fn list_agents(&self) -> Vec<AgentMeta> {
        builtin_catalog()
    }

    /// Creates a new agent session. Returns the session ID.
    pub fn start_session(&self, agent_id: &str) -> Result<String, AgentError> {
        self.start_session_with_agent(build_agent(agent_id)?)
    }

    /// Creates a session for an already-built agent, bypassing `build_agent`.
    /// Used by custom models, which are constructed from raw IR rather than
    /// looked up by id.
    pub fn start_session_with_agent(&self, mut agent: Box<dyn Agent>) -> Result<String, AgentError> {
        agent.init()?;

        let id = new_session_id();
        self.sessions.lock().unwrap().insert(id.clone(), Arc::new(Mutex::new(agent)));
        Ok(id)
    }

    /// Calls the agent for this session and returns its chosen move.
    pub fn request_move(
        &self,
        session_id: &str,
        state: &crate::game::types::GameState,
        deadline: std::time::Duration,
    ) -> Result<crate::game::types::Move, AgentError> {
        let agent = self
            .sessions
            .lock()
            .unwrap()
            .get(session_id)
            .cloned()
            .ok_or_else(|| AgentError::Internal(format!("session not found: {session_id}")))?;

        let mv = agent
            .lock()
            .map_err(|_| AgentError::Internal("the agent panicked on an earlier move".into()))?
            .next_move(state, deadline)?;

        // Re-validate: the agent's move must be legal in the given state.
        let legal = crate::game::rules::legal_moves(state);
        if !legal.iter().any(|m| m.sb == mv.sb && m.cell == mv.cell) {
            return Err(AgentError::Internal(format!(
                "agent returned illegal move: sb={} cell={}",
                mv.sb, mv.cell
            )));
        }

        Ok(mv)
    }

    /// Removes the session, calling `on_game_end` on the agent. Waits for a move
    /// in progress, so call it from a worker thread.
    pub fn stop_session(&self, session_id: &str) {
        let removed = self.sessions.lock().unwrap().remove(session_id);
        if let Some(agent) = removed {
            if let Ok(mut agent) = agent.lock() {
                agent.on_game_end();
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use std::sync::mpsc::{channel, Receiver, Sender};
    use std::time::Duration;

    use super::*;
    use crate::game::rules::legal_moves;
    use crate::game::types::{GameState, Move};

    /// Signals when it starts thinking and answers only when told to.
    struct BlockedAgent {
        meta: AgentMeta,
        started: Sender<()>,
        resume: Receiver<()>,
    }

    impl Agent for BlockedAgent {
        fn meta(&self) -> &AgentMeta {
            &self.meta
        }

        fn next_move(&mut self, state: &GameState, _deadline: Duration) -> Result<Move, AgentError> {
            self.started.send(()).unwrap();
            self.resume.recv().unwrap();
            Ok(legal_moves(state)[0].clone())
        }
    }

    #[test]
    fn a_busy_session_does_not_block_the_others() {
        let registry = AgentRegistry::new();
        let (started, on_started) = channel();
        let (resume, on_resume) = channel();
        let meta = builtin_catalog().remove(0);
        let busy = registry
            .start_session_with_agent(Box::new(BlockedAgent { meta, started, resume: on_resume }))
            .unwrap();
        let other = registry.start_session("builtin.flat_mc.easy").unwrap();

        let shared = registry.clone();
        let thinking = std::thread::spawn(move || {
            shared.request_move(&busy, &GameState::initial(), Duration::from_millis(50))
        });
        on_started.recv().unwrap();

        // With a registry-wide lock this call would never return.
        registry.request_move(&other, &GameState::initial(), Duration::from_millis(50)).unwrap();
        registry.stop_session(&other);

        resume.send(()).unwrap();
        thinking.join().unwrap().unwrap();
    }
}
