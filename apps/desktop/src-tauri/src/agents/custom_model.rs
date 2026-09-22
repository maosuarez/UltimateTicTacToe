//! Interpreter for custom AI models built in the visual AI Builder (openspec
//! change `ai-engineer-mvp`, design Decision 3) and the `CustomModelAgent`
//! that plugs it into the existing `Agent` trait.
//!
//! The IR (see `ir.rs`) is a small DAG rooted at a *selector* node. Evaluating
//! a selector yields a move; `win_or_block` and `best_scored` evaluate their
//! input nodes recursively. Heavy lifting reuses the built-in agents' search
//! code (`flat_mc::best_move`, `MinimaxAgent`).
//!
//! Guarantees of `CustomModelAgent::next_move`:
//! - never panics and never returns an illegal move: any evaluation failure
//!   (depth limit, timeout, malformed graph) falls back to a random legal move;
//! - per-move budget is `min(deadline, MOVE_TIMEOUT)`, enforced cooperatively
//!   (checked on every node entry and between search candidates), so a move
//!   may overshoot slightly but cannot run away;
//! - recursion depth is capped at `MAX_EVAL_DEPTH`.
//!
//! Semantics of the starter blocks:
//! - Scorers rate a candidate move by its cell index within the sub-board:
//!   `prefer_center` gives `weight` to cell 4, `prefer_corner` gives `weight`
//!   to cells 0/2/6/8, `random_noise` gives a uniform random value in
//!   `[0, weight)`.
//! - `best_scored` plays the highest total score; ties go to the first move in
//!   `legal_moves` order, so a model without `random_noise` is deterministic.
//! - `win_or_block` takes an immediate game win if one exists. Otherwise, if
//!   some (but not all) moves would let the opponent win the game on their
//!   very next move, it plays the `fallback` move when that move is safe and
//!   the first safe move when it is not. With no such threat it plays
//!   `fallback`.
//!
//! Semantics of the IR v2 blocks (sensors, logic, rule, actions; see `ir.rs`
//! for the node kinds and `IrCounter`/`IrComparison`):
//! - Sensors (`cell_is_empty`, `count_check`, `can_win_now`,
//!   `opponent_can_win_now`) and logic (`all_of`, `any_of`, `not_this`) all
//!   output a `condition` and are evaluated by `Interpreter::condition`, the
//!   condition-side counterpart of `select`: it checks the deadline and the
//!   depth cap on entry to every node, exactly like `select`, and recurses
//!   through `depth + 1`.
//! - `cell_is_empty { cell }` is computed from `legal_moves(state)` (some
//!   legal move has `mv.cell == cell`), not from the raw board cell, so it is
//!   correct whether the sub-board is forced or free.
//! - `count_check { counter, comparison, value }` computes `counter(state)`
//!   (see `IrCounter`'s doc comment in `ir.rs` for exactly what each counter
//!   counts, including the forced-vs-free-sub-board rule for the
//!   `*_in_board` counters) and applies `comparison` against `value`.
//! - `can_win_now` / `opponent_can_win_now` reuse the existing `is_win_for` /
//!   `opponent_can_win` tactical helpers: `can_win_now` is true iff some
//!   legal move wins the whole game for the side to move; `opponent_can_win_now`
//!   is true iff, after some legal move of ours, the opponent would have a
//!   move that wins the whole game.
//! - `all_of` / `any_of` are AND / OR over their `conditions` inputs and
//!   short-circuit (no further inputs are evaluated once the result is
//!   decided), but the deadline is still checked on every node actually
//!   entered. `not_this` negates its single `condition` input.
//! - `if_then_else` evaluates `test`; on true it evaluates `then` via
//!   `select(.., depth + 1)`; on false it evaluates `otherwise` the same way
//!   when connected (it is an optional port), otherwise it returns a
//!   uniformly random legal move.
//! - Reaching a `selector`/`scorer` node from `condition` is
//!   `EvalError::WrongNodeType`; reaching a `condition` node from `select` is
//!   likewise `WrongNodeType` — cross-type plugging is caught by
//!   `IrModel::validate` and never reaches the interpreter for a valid model,
//!   but the interpreter still fails safely (never panics) if it ever does.
//! - Actions (`play_center`, `play_corner`, `play_cell`) filter
//!   `legal_moves(state)` and take the first match in `legal_moves` order
//!   (deterministic); when no legal move matches, they fall back to a
//!   uniformly random legal move, exactly like every other fallback path in
//!   this module.

use std::time::{Duration, Instant};

use rand::{rngs::StdRng, Rng, SeedableRng};
use thiserror::Error;

use crate::game::{
    rules::{apply_move, game_result, legal_moves},
    types::{GameState, Move, Player, SubBoardResult},
};

use super::contract::{Agent, AgentError, AgentMeta, Difficulty};
use super::flat_mc;
use super::ir::{IrComparison, IrCounter, IrError, IrModel, IrNodeKind, MAX_NODES};
use super::minimax::MinimaxAgent;

/// Hard cap on the time budget of one move, regardless of the caller's deadline.
pub const MOVE_TIMEOUT: Duration = Duration::from_secs(5);

/// Selector nesting limit. Equal to the node limit: an acyclic graph can never
/// nest deeper than its node count, so this only trips on unvalidated cycles.
const MAX_EVAL_DEPTH: usize = MAX_NODES;

const CENTER_CELL: usize = 4;
const CORNER_CELLS: [usize; 4] = [0, 2, 6, 8];

// ─── Errors ───────────────────────────────────────────────────────────────────

#[derive(Debug, Error)]
pub enum CustomModelError {
    #[error("invalid model JSON: {0}")]
    Parse(#[from] serde_json::Error),
    #[error("invalid model: {0}")]
    Invalid(#[from] IrError),
}

/// Why evaluating the model graph failed; never crosses the agent boundary
/// (the agent falls back to a random legal move).
#[derive(Debug, Error)]
enum EvalError {
    #[error("evaluation depth limit exceeded")]
    DepthExceeded,
    #[error("move time budget exhausted")]
    Timeout,
    #[error("model references missing node {0}")]
    MissingNode(String),
    #[error("node {node} is missing its {port} input")]
    MissingInput { node: String, port: String },
    #[error("node {0} has the wrong output type here")]
    WrongNodeType(String),
    #[error(transparent)]
    Agent(#[from] AgentError),
}

/// Parses raw IR JSON and validates it. Unsigned IR is accepted.
pub fn parse_ir(ir_json: &str) -> Result<IrModel, CustomModelError> {
    let model: IrModel = serde_json::from_str(ir_json)?;
    model.validate()?;
    Ok(model)
}

// ─── Agent ────────────────────────────────────────────────────────────────────

pub struct CustomModelAgent {
    meta: AgentMeta,
    model: IrModel,
    rng: StdRng,
}

impl CustomModelAgent {
    /// Validates `model` and wraps it. Unsigned models are accepted (test-play).
    pub fn new(model: IrModel) -> Result<Self, IrError> {
        Self::with_rng(model, StdRng::from_entropy())
    }

    /// Parses raw IR JSON, then validates it.
    pub fn from_json(ir_json: &str) -> Result<Self, CustomModelError> {
        Ok(Self::new(parse_ir(ir_json)?)?)
    }

    fn with_rng(model: IrModel, rng: StdRng) -> Result<Self, IrError> {
        model.validate()?;
        let meta = AgentMeta {
            id: format!("custom.{}", model.name),
            name: model.name.clone(),
            version: model.version.to_string(),
            author: model
                .signed_by
                .as_ref()
                .map_or_else(|| "Unsigned".to_string(), |s| s.display_name.clone()),
            difficulty: Difficulty::Medium, // no meaningful difficulty for custom models
            description: "Custom model built in the AI Builder.".into(),
        };
        Ok(Self { meta, model, rng })
    }
}

impl Agent for CustomModelAgent {
    fn meta(&self) -> &AgentMeta {
        &self.meta
    }

    fn next_move(&mut self, state: &GameState, deadline: Duration) -> Result<Move, AgentError> {
        choose_move(&self.model, &mut self.rng, state, deadline)
    }
}

/// Runs the model and guarantees a legal result (see module docs). Shared by
/// `CustomModelAgent::next_move` and the stateless `execute_ast_turn` IPC
/// command (`commands.rs`), so the two call paths cannot drift apart.
pub(crate) fn choose_move(
    model: &IrModel,
    rng: &mut StdRng,
    state: &GameState,
    deadline: Duration,
) -> Result<Move, AgentError> {
    let legal = legal_moves(state);
    if legal.is_empty() {
        return Err(AgentError::NoLegalMoves);
    }

    let mut interpreter = Interpreter {
        model,
        rng,
        deadline_at: Instant::now() + deadline.min(MOVE_TIMEOUT),
    };
    match interpreter.select(&model.root, state, 0) {
        Ok(mv) if legal.contains(&mv) => Ok(mv),
        _ => Ok(random_move(&legal, interpreter.rng)),
    }
}

fn random_move(legal: &[Move], rng: &mut impl Rng) -> Move {
    legal[rng.gen_range(0..legal.len())]
}

// ─── Interpreter ──────────────────────────────────────────────────────────────

struct Interpreter<'a> {
    model: &'a IrModel,
    rng: &'a mut StdRng,
    deadline_at: Instant,
}

impl<'a> Interpreter<'a> {
    fn remaining(&self) -> Duration {
        self.deadline_at.saturating_duration_since(Instant::now())
    }

    fn kind(&self, node_id: &str) -> Result<&'a IrNodeKind, EvalError> {
        let model: &'a IrModel = self.model;
        model
            .nodes
            .iter()
            .find(|n| n.id == node_id)
            .map(|n| &n.kind)
            .ok_or_else(|| EvalError::MissingNode(node_id.to_string()))
    }

    /// Ids of the nodes wired into `port` of `node_id`, in edge order.
    fn inputs(&self, node_id: &str, port: &str) -> Vec<&'a str> {
        let model: &'a IrModel = self.model;
        model
            .edges
            .iter()
            .filter(|e| e.to == node_id && e.to_port == port)
            .map(|e| e.from.as_str())
            .collect()
    }

    fn select(&mut self, node_id: &str, state: &GameState, depth: usize) -> Result<Move, EvalError> {
        if depth > MAX_EVAL_DEPTH {
            return Err(EvalError::DepthExceeded);
        }
        if Instant::now() >= self.deadline_at {
            return Err(EvalError::Timeout);
        }

        match self.kind(node_id)? {
            IrNodeKind::RandomMove => {
                let legal = legal_moves(state);
                if legal.is_empty() {
                    return Err(AgentError::NoLegalMoves.into());
                }
                Ok(random_move(&legal, self.rng))
            }
            IrNodeKind::Minimax { depth: plies } => {
                Ok(MinimaxAgent::with_depth(*plies).next_move(state, self.remaining())?)
            }
            IrNodeKind::FlatMonteCarlo { playouts } => Ok(flat_mc::best_move(
                state,
                *playouts,
                self.rng,
                Some(self.deadline_at),
            )?),
            IrNodeKind::WinOrBlock => self.win_or_block(node_id, state, depth),
            IrNodeKind::BestScored => self.best_scored(node_id, state),
            IrNodeKind::IfThenElse => self.if_then_else(node_id, state, depth),
            IrNodeKind::PlayCenter => self.play_filtered(state, |mv| mv.cell == CENTER_CELL),
            IrNodeKind::PlayCorner => self.play_filtered(state, |mv| CORNER_CELLS.contains(&mv.cell)),
            IrNodeKind::PlayCell { cell } => {
                let cell = *cell as usize;
                self.play_filtered(state, move |mv| mv.cell == cell)
            }
            IrNodeKind::PreferCenter { .. }
            | IrNodeKind::PreferCorner { .. }
            | IrNodeKind::RandomNoise { .. }
            | IrNodeKind::CellIsEmpty { .. }
            | IrNodeKind::CountCheck { .. }
            | IrNodeKind::CanWinNow
            | IrNodeKind::OpponentCanWinNow
            | IrNodeKind::AllOf
            | IrNodeKind::AnyOf
            | IrNodeKind::NotThis => Err(EvalError::WrongNodeType(node_id.to_string())),
        }
    }

    /// Evaluates the `test` input, then evaluates `then` (test true) or
    /// `otherwise` (test false) through `select`, so the depth cap and
    /// deadline still apply. `otherwise` is optional: when unconnected on a
    /// false test, falls back to a uniformly random legal move.
    fn if_then_else(&mut self, node_id: &str, state: &GameState, depth: usize) -> Result<Move, EvalError> {
        let test_id = self.inputs(node_id, "test").first().copied().ok_or_else(|| {
            EvalError::MissingInput { node: node_id.to_string(), port: "test".into() }
        })?;
        if self.condition(test_id, state, depth + 1)? {
            let then_id = self.inputs(node_id, "then").first().copied().ok_or_else(|| {
                EvalError::MissingInput { node: node_id.to_string(), port: "then".into() }
            })?;
            self.select(then_id, state, depth + 1)
        } else {
            match self.inputs(node_id, "otherwise").first().copied() {
                Some(otherwise_id) => self.select(otherwise_id, state, depth + 1),
                None => {
                    let legal = legal_moves(state);
                    if legal.is_empty() {
                        return Err(AgentError::NoLegalMoves.into());
                    }
                    Ok(random_move(&legal, self.rng))
                }
            }
        }
    }

    /// The first legal move matching `pred`, in `legal_moves` order; falls
    /// back to a uniformly random legal move when none matches. Shared by
    /// `play_center` / `play_corner` / `play_cell`.
    fn play_filtered(&mut self, state: &GameState, pred: impl Fn(Move) -> bool) -> Result<Move, EvalError> {
        let legal = legal_moves(state);
        if legal.is_empty() {
            return Err(AgentError::NoLegalMoves.into());
        }
        Ok(legal.iter().copied().find(|&mv| pred(mv)).unwrap_or_else(|| random_move(&legal, self.rng)))
    }

    /// Condition-output node evaluator: the `condition` counterpart of
    /// `select`. Checks the deadline and depth cap on entry to every node,
    /// exactly like `select`, and recurses through `depth + 1`.
    fn condition(&mut self, node_id: &str, state: &GameState, depth: usize) -> Result<bool, EvalError> {
        if depth > MAX_EVAL_DEPTH {
            return Err(EvalError::DepthExceeded);
        }
        if Instant::now() >= self.deadline_at {
            return Err(EvalError::Timeout);
        }

        match self.kind(node_id)? {
            IrNodeKind::CellIsEmpty { cell } => {
                let cell = *cell as usize;
                Ok(legal_moves(state).iter().any(|mv| mv.cell == cell))
            }
            IrNodeKind::CountCheck { counter, comparison, value } => {
                Ok(compare(count(*counter, state), *comparison, *value))
            }
            IrNodeKind::CanWinNow => {
                let me = state.turn;
                Ok(legal_moves(state).into_iter().any(|mv| is_win_for(&apply_move(state, mv), me)))
            }
            IrNodeKind::OpponentCanWinNow => {
                Ok(legal_moves(state).into_iter().any(|mv| opponent_can_win(&apply_move(state, mv))))
            }
            IrNodeKind::AllOf => {
                for input_id in self.inputs(node_id, "conditions") {
                    if !self.condition(input_id, state, depth + 1)? {
                        return Ok(false);
                    }
                }
                Ok(true)
            }
            IrNodeKind::AnyOf => {
                for input_id in self.inputs(node_id, "conditions") {
                    if self.condition(input_id, state, depth + 1)? {
                        return Ok(true);
                    }
                }
                Ok(false)
            }
            IrNodeKind::NotThis => {
                let input_id = self.inputs(node_id, "condition").first().copied().ok_or_else(|| {
                    EvalError::MissingInput { node: node_id.to_string(), port: "condition".into() }
                })?;
                Ok(!self.condition(input_id, state, depth + 1)?)
            }
            IrNodeKind::RandomMove
            | IrNodeKind::Minimax { .. }
            | IrNodeKind::FlatMonteCarlo { .. }
            | IrNodeKind::WinOrBlock
            | IrNodeKind::BestScored
            | IrNodeKind::IfThenElse
            | IrNodeKind::PlayCenter
            | IrNodeKind::PlayCorner
            | IrNodeKind::PlayCell { .. }
            | IrNodeKind::PreferCenter { .. }
            | IrNodeKind::PreferCorner { .. }
            | IrNodeKind::RandomNoise { .. } => Err(EvalError::WrongNodeType(node_id.to_string())),
        }
    }

    fn win_or_block(&mut self, node_id: &str, state: &GameState, depth: usize) -> Result<Move, EvalError> {
        let legal = legal_moves(state);
        let me = state.turn;

        if let Some(&winning) = legal.iter().find(|&&mv| is_win_for(&apply_move(state, mv), me)) {
            return Ok(winning);
        }

        let safe: Vec<Move> = legal
            .iter()
            .copied()
            .filter(|&mv| !opponent_can_win(&apply_move(state, mv)))
            .collect();
        let threatened = !safe.is_empty() && safe.len() < legal.len();

        let fallback_id = self.inputs(node_id, "fallback").first().copied().ok_or_else(|| {
            EvalError::MissingInput { node: node_id.to_string(), port: "fallback".into() }
        })?;
        let fallback = self.select(fallback_id, state, depth + 1);

        if !threatened {
            return fallback;
        }
        match fallback {
            Ok(mv) if safe.contains(&mv) => Ok(mv),
            _ => Ok(safe[0]),
        }
    }

    fn best_scored(&mut self, node_id: &str, state: &GameState) -> Result<Move, EvalError> {
        let scorers = self
            .inputs(node_id, "scorers")
            .into_iter()
            .map(|id| self.kind(id))
            .collect::<Result<Vec<_>, _>>()?;

        let mut best: Option<(Move, f64)> = None;
        for mv in legal_moves(state) {
            let mut total = 0.0;
            for scorer in &scorers {
                total += self.score(scorer, mv)?;
            }
            if best.is_none_or(|(_, best_total)| total > best_total) {
                best = Some((mv, total));
            }
        }
        best.map(|(mv, _)| mv).ok_or_else(|| AgentError::NoLegalMoves.into())
    }

    fn score(&mut self, scorer: &IrNodeKind, mv: Move) -> Result<f64, EvalError> {
        match scorer {
            IrNodeKind::PreferCenter { weight } => Ok(if mv.cell == CENTER_CELL { *weight } else { 0.0 }),
            IrNodeKind::PreferCorner { weight } => {
                Ok(if CORNER_CELLS.contains(&mv.cell) { *weight } else { 0.0 })
            }
            IrNodeKind::RandomNoise { weight } => Ok(self.rng.gen::<f64>() * weight),
            _ => Err(EvalError::WrongNodeType("scorer input".into())),
        }
    }
}

// ─── Sensors ──────────────────────────────────────────────────────────────────

/// The player who owns a decided sub-board, or `None` for a draw. Mirrors the
/// `check_meta` rule: a draw counts for neither player.
fn sub_board_owner(result: SubBoardResult) -> Option<Player> {
    match result {
        SubBoardResult::X => Some(Player::X),
        SubBoardResult::O => Some(Player::O),
        SubBoardResult::Draw => None,
    }
}

/// The cells a `*_in_board` counter looks at: the active sub-board's 9 cells
/// when forced, all 81 board cells when free (`active_sb: None`). See
/// `IrCounter` in `ir.rs`.
fn cells_in_scope(state: &GameState) -> Vec<Option<Player>> {
    match state.active_sb {
        Some(idx) => state.sb[idx].cells.clone(),
        None => state.sb.iter().flat_map(|sb| sb.cells.iter().copied()).collect(),
    }
}

/// Computes an `IrCounter`'s value for `state`. See `IrCounter`'s doc comment
/// in `ir.rs` for exact semantics.
fn count(counter: IrCounter, state: &GameState) -> u32 {
    let me = state.turn;
    let opp = me.opponent();
    match counter {
        IrCounter::MovesPlayed => {
            state.sb.iter().flat_map(|sb| sb.cells.iter()).filter(|c| c.is_some()).count() as u32
        }
        IrCounter::MySubBoards => state
            .sb
            .iter()
            .filter(|sb| sb.winner.and_then(sub_board_owner) == Some(me))
            .count() as u32,
        IrCounter::OpponentSubBoards => state
            .sb
            .iter()
            .filter(|sb| sb.winner.and_then(sub_board_owner) == Some(opp))
            .count() as u32,
        IrCounter::MyMarksInBoard => {
            cells_in_scope(state).iter().filter(|c| **c == Some(me)).count() as u32
        }
        IrCounter::OpponentMarksInBoard => {
            cells_in_scope(state).iter().filter(|c| **c == Some(opp)).count() as u32
        }
        IrCounter::EmptyCellsInBoard => cells_in_scope(state).iter().filter(|c| c.is_none()).count() as u32,
    }
}

/// Integer comparison of an `IrCounter`'s value against a `CountCheck.value`.
fn compare(actual: u32, comparison: IrComparison, expected: u32) -> bool {
    match comparison {
        IrComparison::Eq => actual == expected,
        IrComparison::Neq => actual != expected,
        IrComparison::Gt => actual > expected,
        IrComparison::Gte => actual >= expected,
        IrComparison::Lt => actual < expected,
        IrComparison::Lte => actual <= expected,
    }
}

// ─── Tactics ──────────────────────────────────────────────────────────────────

fn is_win_for(state: &GameState, player: Player) -> bool {
    matches!(
        (game_result(state), player),
        (Some(SubBoardResult::X), Player::X) | (Some(SubBoardResult::O), Player::O)
    )
}

/// True if the side to move in `state` has a move that wins the whole game.
fn opponent_can_win(state: &GameState) -> bool {
    if game_result(state).is_some() {
        return false;
    }
    let mover = state.turn;
    legal_moves(state)
        .into_iter()
        .any(|mv| is_win_for(&apply_move(state, mv), mover))
}

// ─── Tests ────────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::agents::ir::{IrEdge, IrNode, IR_VERSION};

    fn node(id: &str, kind: IrNodeKind) -> IrNode {
        IrNode { id: id.into(), kind }
    }

    fn edge(from: &str, to: &str, port: &str) -> IrEdge {
        IrEdge { from: from.into(), to: to.into(), to_port: port.into() }
    }

    fn model(root: &str, nodes: Vec<IrNode>, edges: Vec<IrEdge>) -> IrModel {
        IrModel { version: IR_VERSION, name: "test".into(), signed_by: None, root: root.into(), nodes, edges }
    }

    fn single(kind: IrNodeKind) -> IrModel {
        model("a", vec![node("a", kind)], vec![])
    }

    /// root = best_scored(scorers...), scorers given as (id, kind).
    fn scored(scorers: Vec<(&str, IrNodeKind)>) -> IrModel {
        let mut nodes = vec![node("root", IrNodeKind::BestScored)];
        let mut edges = vec![];
        for (id, kind) in scorers {
            edges.push(edge(id, "root", "scorers"));
            nodes.push(node(id, kind));
        }
        model("root", nodes, edges)
    }

    fn agent(model: IrModel, seed: u64) -> CustomModelAgent {
        CustomModelAgent::with_rng(model, StdRng::seed_from_u64(seed)).unwrap()
    }

    const BUDGET: Duration = Duration::from_secs(2);

    fn assert_legal(state: &GameState, mv: Move) {
        assert!(legal_moves(state).contains(&mv), "illegal move {mv:?}");
    }

    /// Plays a full game between two models, asserting every move is legal.
    /// Returns the move list.
    fn play_game(x: IrModel, o: IrModel, seed: u64) -> Vec<Move> {
        let mut ax = agent(x, seed);
        let mut ao = agent(o, seed + 1);
        let mut state = GameState::initial();
        let mut moves = vec![];
        while game_result(&state).is_none() {
            let a = if state.turn == Player::X { &mut ax } else { &mut ao };
            let mv = a.next_move(&state, BUDGET).unwrap();
            assert_legal(&state, mv);
            moves.push(mv);
            state = apply_move(&state, mv);
        }
        moves
    }

    /// O owns sub-boards 4 and 5 and has two-in-a-row in sub-board 3, so any
    /// X move that lets O reach sub-board 3 (cell 3, or a free choice via the
    /// won boards 4/5) loses the game on the spot.
    fn threat_state() -> GameState {
        let mut state = GameState::initial();
        state.sb[3].cells[0] = Some(Player::O);
        state.sb[3].cells[1] = Some(Player::O);
        state.sb[4].winner = Some(SubBoardResult::O);
        state.sb[5].winner = Some(SubBoardResult::O);
        state
    }

    /// X wins the whole game by playing sub-board 0 cell 2.
    fn winning_state() -> GameState {
        let mut state = GameState::initial();
        state.sb[0].cells[0] = Some(Player::X);
        state.sb[0].cells[1] = Some(Player::X);
        state.sb[1].winner = Some(SubBoardResult::X);
        state.sb[2].winner = Some(SubBoardResult::X);
        state.active_sb = Some(0);
        state
    }

    fn win_or_block_over(fallback: IrNodeKind) -> IrModel {
        model(
            "root",
            vec![node("root", IrNodeKind::WinOrBlock), node("fb", fallback)],
            vec![edge("fb", "root", "fallback")],
        )
    }

    /// `win_or_block` whose fallback is a `best_scored` over `scorers`.
    fn win_or_block_over_best_scored(scorers: Vec<(&str, IrNodeKind)>) -> IrModel {
        let mut nodes = vec![node("root", IrNodeKind::WinOrBlock), node("pick", IrNodeKind::BestScored)];
        let mut edges = vec![edge("pick", "root", "fallback")];
        for (id, kind) in scorers {
            edges.push(edge(id, "pick", "scorers"));
            nodes.push(node(id, kind));
        }
        model("root", nodes, edges)
    }

    // ── Each node type ──

    #[test]
    fn every_selector_returns_a_legal_move() {
        let models = vec![
            single(IrNodeKind::RandomMove),
            single(IrNodeKind::Minimax { depth: 1 }),
            single(IrNodeKind::Minimax { depth: 3 }),
            single(IrNodeKind::FlatMonteCarlo { playouts: 5 }),
            win_or_block_over(IrNodeKind::RandomMove),
            scored(vec![("c", IrNodeKind::PreferCenter { weight: 1.0 })]),
        ];
        let mut state = GameState::initial();
        state.sb[0].cells[4] = Some(Player::X);
        state.active_sb = Some(0);
        for (i, m) in models.into_iter().enumerate() {
            let mv = agent(m, i as u64).next_move(&state, BUDGET).unwrap();
            assert_legal(&state, mv);
        }
    }

    #[test]
    fn random_move_respects_active_sub_board() {
        let mut state = GameState::initial();
        state.active_sb = Some(7);
        for seed in 0..20 {
            let mv = agent(single(IrNodeKind::RandomMove), seed).next_move(&state, BUDGET).unwrap();
            assert_eq!(mv.sb, 7);
        }
    }

    #[test]
    fn minimax_node_takes_an_immediate_win() {
        let state = winning_state();
        let mv = agent(single(IrNodeKind::Minimax { depth: 2 }), 1).next_move(&state, BUDGET).unwrap();
        assert_eq!(mv, Move { sb: 0, cell: 2 });
    }

    #[test]
    fn flat_monte_carlo_node_takes_the_only_move() {
        let mut state = GameState::initial();
        for i in 0..9 {
            if i != 2 {
                state.sb[0].cells[i] = Some(if i % 2 == 0 { Player::O } else { Player::X });
            }
        }
        state.active_sb = Some(0);
        let mv = agent(single(IrNodeKind::FlatMonteCarlo { playouts: 5 }), 1).next_move(&state, BUDGET).unwrap();
        assert_eq!(mv, Move { sb: 0, cell: 2 });
    }

    #[test]
    fn prefer_center_picks_a_center_cell_deterministically() {
        let m = scored(vec![("c", IrNodeKind::PreferCenter { weight: 1.0 })]);
        let state = GameState::initial();
        let first = agent(m.clone(), 1).next_move(&state, BUDGET).unwrap();
        let second = agent(m, 99).next_move(&state, BUDGET).unwrap();
        assert_eq!(first.cell, 4);
        assert_eq!(first, second);
    }

    #[test]
    fn prefer_corner_picks_a_corner_cell() {
        let m = scored(vec![("k", IrNodeKind::PreferCorner { weight: 2.0 })]);
        let mv = agent(m, 1).next_move(&GameState::initial(), BUDGET).unwrap();
        assert!(CORNER_CELLS.contains(&mv.cell));
    }

    #[test]
    fn scorer_weights_decide_between_center_and_corner() {
        let corner_wins = scored(vec![
            ("c", IrNodeKind::PreferCenter { weight: 1.0 }),
            ("k", IrNodeKind::PreferCorner { weight: 5.0 }),
        ]);
        let center_wins = scored(vec![
            ("c", IrNodeKind::PreferCenter { weight: 5.0 }),
            ("k", IrNodeKind::PreferCorner { weight: 1.0 }),
        ]);
        let state = GameState::initial();
        assert!(CORNER_CELLS.contains(&agent(corner_wins, 1).next_move(&state, BUDGET).unwrap().cell));
        assert_eq!(agent(center_wins, 1).next_move(&state, BUDGET).unwrap().cell, 4);
    }

    #[test]
    fn random_noise_varies_by_seed_but_is_reproducible() {
        let m = scored(vec![("n", IrNodeKind::RandomNoise { weight: 10.0 })]);
        let state = GameState::initial();
        let picks: Vec<Move> = (0..10).map(|s| agent(m.clone(), s).next_move(&state, BUDGET).unwrap()).collect();
        assert!(picks.iter().any(|p| *p != picks[0]), "noise should vary the choice");
        let again = agent(m, 3).next_move(&state, BUDGET).unwrap();
        assert_eq!(again, picks[3]);
    }

    #[test]
    fn zero_weight_noise_falls_back_to_first_legal_move() {
        let m = scored(vec![("n", IrNodeKind::RandomNoise { weight: 0.0 })]);
        let state = GameState::initial();
        let mv = agent(m, 1).next_move(&state, BUDGET).unwrap();
        assert_eq!(mv, legal_moves(&state)[0]);
    }

    // ── Composition ──

    #[test]
    fn win_or_block_takes_an_immediate_win_over_its_fallback() {
        let state = winning_state();
        for seed in 0..30 {
            let mv = agent(win_or_block_over(IrNodeKind::RandomMove), seed).next_move(&state, BUDGET).unwrap();
            assert_eq!(mv, Move { sb: 0, cell: 2 });
        }
    }

    #[test]
    fn win_or_block_never_hands_the_opponent_an_immediate_win() {
        let state = threat_state();
        let legal = legal_moves(&state);
        let unsafe_count = legal.iter().filter(|&&mv| opponent_can_win(&apply_move(&state, mv))).count();
        assert!(unsafe_count > 0 && unsafe_count < legal.len(), "fixture must contain a threat");

        let mut bare_random_blundered = false;
        for seed in 0..200 {
            let guarded = agent(win_or_block_over(IrNodeKind::RandomMove), seed).next_move(&state, BUDGET).unwrap();
            assert!(!opponent_can_win(&apply_move(&state, guarded)), "seed {seed} blundered: {guarded:?}");

            let bare = agent(single(IrNodeKind::RandomMove), seed).next_move(&state, BUDGET).unwrap();
            bare_random_blundered |= opponent_can_win(&apply_move(&state, bare));
        }
        assert!(bare_random_blundered, "test is only meaningful if unguarded random blunders");
    }

    #[test]
    fn win_or_block_keeps_a_safe_fallback_move() {
        // No threat: the fallback's (deterministic) choice is returned as-is.
        let fallback = scored(vec![("c", IrNodeKind::PreferCenter { weight: 1.0 })]);
        let state = GameState::initial();
        let expected = agent(fallback, 1).next_move(&state, BUDGET).unwrap();

        let composed = model(
            "root",
            vec![
                node("root", IrNodeKind::WinOrBlock),
                node("pick", IrNodeKind::BestScored),
                node("c", IrNodeKind::PreferCenter { weight: 1.0 }),
            ],
            vec![edge("pick", "root", "fallback"), edge("c", "pick", "scorers")],
        );
        assert_eq!(agent(composed, 2).next_move(&state, BUDGET).unwrap(), expected);
    }

    #[test]
    fn win_or_block_over_minimax_composes() {
        let m = win_or_block_over(IrNodeKind::Minimax { depth: 2 });
        assert_eq!(agent(m.clone(), 1).next_move(&winning_state(), BUDGET).unwrap(), Move { sb: 0, cell: 2 });
        let state = threat_state();
        let mv = agent(m, 1).next_move(&state, BUDGET).unwrap();
        assert!(!opponent_can_win(&apply_move(&state, mv)));
    }

    #[test]
    fn deepest_valid_chain_evaluates() {
        // 31 win_or_block nodes over a random_move leaf: 32 nodes, the maximum.
        let mut nodes = vec![];
        let mut edges = vec![];
        for i in 0..31 {
            nodes.push(node(&format!("w{i}"), IrNodeKind::WinOrBlock));
            let next = if i == 30 { "leaf".to_string() } else { format!("w{}", i + 1) };
            edges.push(edge(&next, &format!("w{i}"), "fallback"));
        }
        nodes.push(node("leaf", IrNodeKind::RandomMove));
        let m = model("w0", nodes, edges);
        assert_eq!(m.validate(), Ok(()));

        let mut rng = StdRng::seed_from_u64(1);
        let mut interpreter = Interpreter { model: &m, rng: &mut rng, deadline_at: Instant::now() + BUDGET };
        assert!(interpreter.select("w0", &GameState::initial(), 0).is_ok());
    }

    // ── Safety ──

    #[test]
    fn cyclic_unvalidated_graph_hits_the_depth_limit_and_falls_back() {
        let m = model(
            "a",
            vec![node("a", IrNodeKind::WinOrBlock), node("b", IrNodeKind::WinOrBlock)],
            vec![edge("b", "a", "fallback"), edge("a", "b", "fallback")],
        );
        let state = GameState::initial();

        let mut rng = StdRng::seed_from_u64(1);
        let mut interpreter = Interpreter { model: &m, rng: &mut rng, deadline_at: Instant::now() + BUDGET };
        assert!(matches!(interpreter.select("a", &state, 0), Err(EvalError::DepthExceeded)));

        let mv = choose_move(&m, &mut rng, &state, BUDGET).unwrap();
        assert_legal(&state, mv);
    }

    #[test]
    fn malformed_graph_falls_back_to_a_legal_move() {
        let missing_input = single(IrNodeKind::WinOrBlock);
        let scorer_root = single(IrNodeKind::PreferCenter { weight: 1.0 });
        let dangling = model("ghost", vec![node("a", IrNodeKind::RandomMove)], vec![]);
        let state = GameState::initial();
        let mut rng = StdRng::seed_from_u64(1);
        for m in [missing_input, scorer_root, dangling] {
            let mv = choose_move(&m, &mut rng, &state, BUDGET).unwrap();
            assert_legal(&state, mv);
        }
    }

    #[test]
    fn exhausted_budget_still_returns_a_legal_move() {
        let state = GameState::initial();
        for m in [single(IrNodeKind::Minimax { depth: 5 }), single(IrNodeKind::FlatMonteCarlo { playouts: 200 })] {
            let mv = agent(m, 1).next_move(&state, Duration::ZERO).unwrap();
            assert_legal(&state, mv);
        }
    }

    #[test]
    fn heavy_nodes_respect_a_short_deadline() {
        let state = GameState::initial();
        let deadline = Duration::from_millis(150);
        for m in [single(IrNodeKind::Minimax { depth: 5 }), single(IrNodeKind::FlatMonteCarlo { playouts: 200 })] {
            let start = Instant::now();
            let mv = agent(m, 1).next_move(&state, deadline).unwrap();
            assert_legal(&state, mv);
            assert!(start.elapsed() < Duration::from_secs(1), "took {:?}", start.elapsed());
        }
    }

    #[test]
    fn caller_deadline_above_the_cap_is_clamped() {
        let start = Instant::now();
        let mut a = agent(single(IrNodeKind::Minimax { depth: 5 }), 1);
        let mv = a.next_move(&GameState::initial(), Duration::from_secs(3600)).unwrap();
        assert_legal(&GameState::initial(), mv);
        assert!(start.elapsed() < MOVE_TIMEOUT + Duration::from_secs(1));
    }

    #[test]
    fn no_legal_moves_is_reported() {
        let mut state = GameState::initial();
        for sb in &mut state.sb {
            sb.winner = Some(SubBoardResult::X);
        }
        let err = agent(single(IrNodeKind::RandomMove), 1).next_move(&state, BUDGET).unwrap_err();
        assert!(matches!(err, AgentError::NoLegalMoves));
    }

    // ── Invariants over whole games ──

    #[test]
    fn every_move_of_full_games_is_legal() {
        let models = || {
            vec![
                single(IrNodeKind::RandomMove),
                scored(vec![
                    ("c", IrNodeKind::PreferCenter { weight: 2.0 }),
                    ("n", IrNodeKind::RandomNoise { weight: 3.0 }),
                ]),
                win_or_block_over(IrNodeKind::FlatMonteCarlo { playouts: 2 }),
                win_or_block_over(IrNodeKind::Minimax { depth: 1 }),
            ]
        };
        for (i, x) in models().into_iter().enumerate() {
            for (j, o) in models().into_iter().enumerate() {
                let moves = play_game(x.clone(), o, (i * 10 + j) as u64);
                assert!(!moves.is_empty() && moves.len() <= 81);
            }
        }
    }

    #[test]
    fn seeded_games_are_reproducible() {
        let m = scored(vec![("n", IrNodeKind::RandomNoise { weight: 5.0 })]);
        assert_eq!(play_game(m.clone(), m.clone(), 7), play_game(m.clone(), m, 7));
    }

    #[test]
    fn deterministic_models_play_identical_games() {
        let m = scored(vec![("c", IrNodeKind::PreferCenter { weight: 1.0 })]);
        assert_eq!(play_game(m.clone(), m.clone(), 1), play_game(m.clone(), m, 2));
    }

    // ── Rejecting invalid IR ──

    #[test]
    fn from_json_accepts_unsigned_models_and_sets_meta() {
        let json = r#"{"version":1,"name":"Zed","root":"a","nodes":[{"id":"a","type":"random_move"}],"edges":[]}"#;
        let a = CustomModelAgent::from_json(json).unwrap();
        assert_eq!(a.meta().name, "Zed");
        assert_eq!(a.meta().author, "Unsigned");
    }

    #[test]
    fn from_json_rejects_malformed_and_unknown_input() {
        assert!(matches!(CustomModelAgent::from_json("not json"), Err(CustomModelError::Parse(_))));
        let unknown_type = r#"{"version":1,"name":"m","root":"a","nodes":[{"id":"a","type":"exec_python"}],"edges":[]}"#;
        assert!(matches!(CustomModelAgent::from_json(unknown_type), Err(CustomModelError::Parse(_))));
    }

    #[test]
    fn new_rejects_invalid_models() {
        let cyclic = model(
            "a",
            vec![node("a", IrNodeKind::WinOrBlock), node("b", IrNodeKind::WinOrBlock)],
            vec![edge("b", "a", "fallback"), edge("a", "b", "fallback")],
        );
        assert!(matches!(CustomModelAgent::new(cyclic), Err(IrError::Cycle)));
        assert!(CustomModelAgent::new(single(IrNodeKind::Minimax { depth: 9 })).is_err());
        assert!(CustomModelAgent::new(single(IrNodeKind::WinOrBlock)).is_err());
        let json_out_of_range = r#"{"version":1,"name":"m","root":"a","nodes":[{"id":"a","type":"flat_monte_carlo","playouts":0}],"edges":[]}"#;
        assert!(matches!(CustomModelAgent::from_json(json_out_of_range), Err(CustomModelError::Invalid(_))));
    }

    // ═══════════════════════════════════════════════════════════════════════
    // Part B — what each block actually DOES, and relative strength.
    //
    // White-box: several tests below construct an `Interpreter` directly and
    // call its private `score` method. That's legitimate here because this
    // `mod tests` is a *descendant* module of `custom_model` (Rust privacy is
    // scoped by module tree, not by type), so it sees exactly the same
    // private items the interpreter itself uses — no `pub(crate)` escape
    // hatch needed just for tests.
    // ═══════════════════════════════════════════════════════════════════════

    #[test]
    fn random_move_visits_many_different_cells_over_seeds() {
        let mut state = GameState::initial();
        state.active_sb = Some(0); // exactly 9 candidate cells
        // `Move` isn't `Hash`; a `(sb, cell)` tuple is an equivalent key.
        let mut seen: std::collections::HashSet<(usize, usize)> = std::collections::HashSet::new();
        for seed in 0..60 {
            let mv = agent(single(IrNodeKind::RandomMove), seed).next_move(&state, BUDGET).unwrap();
            assert_eq!(mv.sb, 0);
            seen.insert((mv.sb, mv.cell));
        }
        assert!(seen.len() >= 6, "random_move only ever picked {} of 9 cells across 60 seeds", seen.len());
    }

    #[test]
    fn minimax_avoids_handing_the_opponent_an_immediate_win_when_a_safe_move_exists() {
        let state = threat_state();
        let legal = legal_moves(&state);
        let unsafe_count = legal.iter().filter(|&&mv| opponent_can_win(&apply_move(&state, mv))).count();
        assert!(unsafe_count > 0 && unsafe_count < legal.len(), "fixture must contain a real threat with a safe alternative");

        for depth in [2u32, 3, 5] {
            let mv = agent(single(IrNodeKind::Minimax { depth }), 1).next_move(&state, BUDGET).unwrap();
            assert!(!opponent_can_win(&apply_move(&state, mv)), "minimax depth {depth} blundered: {mv:?}");
        }
    }

    /// A trap: taking the tempting immediate local win in sub-board 0 (cell 2
    /// completes X's own two-in-a-row there, +100 to the depth-1 heuristic)
    /// forces the opponent into sub-board 2 (since `active_sb` becomes the
    /// played cell index), where O already has an open two-in-a-row. O
    /// completes it and, since O already owns sub-boards 5 and 8, that also
    /// completes the meta-column [2, 5, 8] — O wins the whole game.
    ///
    /// depth=1 evaluates only the static heuristic right after its own move
    /// (no adversary lookahead at all), so the huge local-win bonus dominates
    /// and it walks straight into the trap. depth>=2 explores at least one
    /// ply of the opponent's best reply and sees the resulting loss.
    fn minimax_depth_trap_state() -> GameState {
        let mut state = GameState::initial();
        state.sb[0].cells[0] = Some(Player::X);
        state.sb[0].cells[1] = Some(Player::X);
        state.sb[2].cells[0] = Some(Player::O);
        state.sb[2].cells[1] = Some(Player::O);
        state.sb[5].winner = Some(SubBoardResult::O);
        state.sb[8].winner = Some(SubBoardResult::O);
        state.active_sb = None;
        state
    }

    #[test]
    fn minimax_depth_matters_shallow_search_falls_for_a_trap_deeper_search_avoids_it() {
        let state = minimax_depth_trap_state();
        let trap = Move { sb: 0, cell: 2 };
        assert!(opponent_can_win(&apply_move(&state, trap)), "fixture's trap move must actually lose the game");

        let shallow = agent(single(IrNodeKind::Minimax { depth: 1 }), 1).next_move(&state, BUDGET).unwrap();
        assert_eq!(shallow, trap, "depth 1 (no adversary lookahead) is expected to walk into the trap");

        for depth in [2u32, 3, 5] {
            let deep = agent(single(IrNodeKind::Minimax { depth }), 1).next_move(&state, BUDGET).unwrap();
            assert_ne!(deep, trap, "depth {depth} should see the opponent's forced reply and avoid the trap");
            assert!(!opponent_can_win(&apply_move(&state, deep)), "depth {depth} still picked a losing move: {deep:?}");
        }
    }

    #[test]
    fn flat_monte_carlo_reliably_finds_the_winning_move_among_several_options() {
        // `winning_state()`: active_sb forces play into sub-board 0, which has
        // 7 empty cells; exactly one (cell 2) wins the whole game.
        let state = winning_state();
        let winning = Move { sb: 0, cell: 2 };
        const TRIALS: u64 = 20;
        let hits = (0..TRIALS)
            .filter(|&seed| agent(single(IrNodeKind::FlatMonteCarlo { playouts: 40 }), seed).next_move(&state, BUDGET).unwrap() == winning)
            .count();
        assert!(hits as f64 / TRIALS as f64 >= 0.85, "flat_monte_carlo only found the winning move {hits}/{TRIALS} times");
    }

    #[test]
    fn flat_monte_carlo_is_reproducible_for_a_fixed_seed() {
        let state = GameState::initial();
        let m = single(IrNodeKind::FlatMonteCarlo { playouts: 30 });
        assert_eq!(
            agent(m.clone(), 7).next_move(&state, BUDGET).unwrap(),
            agent(m, 7).next_move(&state, BUDGET).unwrap(),
        );
    }

    #[test]
    fn win_or_block_returns_exactly_its_fallbacks_move_when_there_is_no_threat_or_win() {
        // Neutral midgame: no immediate win for X anywhere, no immediate
        // threat from O anywhere. `win_or_block` must return precisely what
        // the fallback alone would have chosen (not just "a similar" move).
        let mut state = GameState::initial();
        state.sb[0].cells[0] = Some(Player::X);
        state.sb[0].cells[4] = Some(Player::O);
        state.active_sb = Some(4);

        let scored_fallback = scored(vec![("c", IrNodeKind::PreferCenter { weight: 1.0 })]);
        let expected_scored = agent(scored_fallback, 3).next_move(&state, BUDGET).unwrap();
        let composed_scored = win_or_block_over_best_scored(vec![("c", IrNodeKind::PreferCenter { weight: 1.0 })]);
        assert_eq!(agent(composed_scored, 3).next_move(&state, BUDGET).unwrap(), expected_scored);

        let minimax_fallback = single(IrNodeKind::Minimax { depth: 3 });
        let expected_minimax = agent(minimax_fallback, 3).next_move(&state, BUDGET).unwrap();
        let composed_minimax = win_or_block_over(IrNodeKind::Minimax { depth: 3 });
        assert_eq!(agent(composed_minimax, 3).next_move(&state, BUDGET).unwrap(), expected_minimax);
    }

    #[test]
    fn best_scored_ties_go_to_the_first_legal_move() {
        // A lone `prefer_corner` scorer ties every corner cell at the same
        // score; the interpreter's `> ` (not `>=`) tie rule keeps the first
        // legal move seen, and in an unconstrained initial state that first
        // move (sb 0, cell 0) is itself a corner, so it wins outright.
        let m = scored(vec![("k", IrNodeKind::PreferCorner { weight: 1.0 })]);
        let state = GameState::initial();
        for seed in 0..5 {
            assert_eq!(agent(m.clone(), seed).next_move(&state, BUDGET).unwrap(), Move { sb: 0, cell: 0 });
        }
    }

    #[test]
    fn best_scored_zero_weight_scorers_contribute_nothing() {
        let m = scored(vec![
            ("c", IrNodeKind::PreferCenter { weight: 0.0 }),
            ("k", IrNodeKind::PreferCorner { weight: 0.0 }),
        ]);
        let state = GameState::initial();
        // Every move now scores 0; falls back to the first-legal-move tie rule.
        assert_eq!(agent(m, 1).next_move(&state, BUDGET).unwrap(), Move { sb: 0, cell: 0 });
    }

    #[test]
    fn best_scored_picks_the_argmax_of_the_summed_scorer_scores() {
        let m = scored(vec![
            ("c", IrNodeKind::PreferCenter { weight: 3.0 }),
            ("k", IrNodeKind::PreferCorner { weight: 1.0 }),
        ]);
        let state = GameState::initial();
        // Hand-sum each legal move's score from the two scorers independently
        // (same white-box `Interpreter::score` the interpreter itself calls),
        // apply the same "first strictly-greater move wins" tie rule, and
        // check the interpreter's actual pick matches the hand-computed argmax.
        let mut rng = StdRng::seed_from_u64(1);
        let mut interp = Interpreter { model: &m, rng: &mut rng, deadline_at: Instant::now() + BUDGET };
        let mut hand_best: Option<(Move, f64)> = None;
        for mv in legal_moves(&state) {
            let total = interp.score(&IrNodeKind::PreferCenter { weight: 3.0 }, mv).unwrap()
                + interp.score(&IrNodeKind::PreferCorner { weight: 1.0 }, mv).unwrap();
            if hand_best.is_none_or(|(_, best)| total > best) {
                hand_best = Some((mv, total));
            }
        }
        let expected = hand_best.unwrap().0;
        assert_eq!(agent(m, 1).next_move(&state, BUDGET).unwrap(), expected);
        assert_eq!(expected, Move { sb: 0, cell: 4 }, "center (weight 3) should outscore any single corner (weight 1)");
    }

    #[test]
    fn prefer_center_scores_exactly_the_center_cell_of_each_sub_board() {
        let dummy = scored(vec![("c", IrNodeKind::PreferCenter { weight: 3.0 })]);
        let mut rng = StdRng::seed_from_u64(1);
        let mut interp = Interpreter { model: &dummy, rng: &mut rng, deadline_at: Instant::now() + BUDGET };
        for sb in 0..9 {
            for cell in 0..9 {
                let s = interp.score(&IrNodeKind::PreferCenter { weight: 3.0 }, Move { sb, cell }).unwrap();
                assert_eq!(s, if cell == CENTER_CELL { 3.0 } else { 0.0 }, "sb={sb} cell={cell}");
            }
        }
    }

    #[test]
    fn prefer_corner_scores_exactly_the_four_corner_cells_of_each_sub_board() {
        let dummy = scored(vec![("k", IrNodeKind::PreferCorner { weight: 2.5 })]);
        let mut rng = StdRng::seed_from_u64(1);
        let mut interp = Interpreter { model: &dummy, rng: &mut rng, deadline_at: Instant::now() + BUDGET };
        for sb in 0..9 {
            for cell in 0..9 {
                let s = interp.score(&IrNodeKind::PreferCorner { weight: 2.5 }, Move { sb, cell }).unwrap();
                assert_eq!(s, if CORNER_CELLS.contains(&cell) { 2.5 } else { 0.0 }, "sb={sb} cell={cell}");
            }
        }
    }

    #[test]
    fn random_noise_score_is_bounded_and_reaches_close_to_its_weight_ceiling() {
        let dummy = scored(vec![("n", IrNodeKind::RandomNoise { weight: 4.0 })]);
        let mut rng = StdRng::seed_from_u64(1);
        let mut interp = Interpreter { model: &dummy, rng: &mut rng, deadline_at: Instant::now() + BUDGET };
        let mut max_seen = 0.0f64;
        for _ in 0..500 {
            let s = interp.score(&IrNodeKind::RandomNoise { weight: 4.0 }, Move { sb: 0, cell: 0 }).unwrap();
            assert!((0.0..4.0).contains(&s), "noise score {s} out of [0, weight)");
            max_seen = max_seen.max(s);
        }
        assert!(max_seen > 3.0, "500 draws never got close to the weight ceiling: max {max_seen}");
    }

    #[test]
    fn random_noise_weight_scales_how_often_it_overrides_a_fixed_corner_bias() {
        // `prefer_corner` gives every corner cell a fixed +1; `random_noise`
        // adds independent jitter to EVERY move, corners included. Restrict to
        // exactly two legal moves — one corner cell (index 0), one non-corner
        // cell (index 1) — so this is a clean head-to-head between two iid
        // `Uniform(0, weight)` draws, one of them offset by the +1 bias:
        // `P(non_corner_wins) = P(noise_nc - noise_c > 1)`. Earlier versions
        // of this test scored ALL 81 board cells at once, so the non-corner
        // draw had to beat the MAX of 36 independent corner draws — a much
        // harder bar that stayed near zero even at high weight. Restricting to
        // one-on-one turns it into `((W-1)^2) / (2*W^2)` for `W > 1` (0 for
        // `W <= 1`): ~38% at `weight=8`, exactly 0 at `weight=0.5`.
        fn two_move_state() -> GameState {
            let mut state = GameState::initial();
            for cell in 2..9 {
                state.sb[0].cells[cell] = Some(if cell % 2 == 0 { Player::X } else { Player::O });
            }
            state.active_sb = Some(0); // legal moves: (0, 0) [corner], (0, 1) [non-corner]
            state
        }

        fn non_corner_win_rate(noise_weight: f64, trials: u64) -> f64 {
            let m = scored(vec![
                ("k", IrNodeKind::PreferCorner { weight: 1.0 }),
                ("n", IrNodeKind::RandomNoise { weight: noise_weight }),
            ]);
            let state = two_move_state();
            assert_eq!(legal_moves(&state).len(), 2, "fixture must have exactly two legal moves");
            let wins = (0..trials)
                .filter(|&seed| agent(m.clone(), seed).next_move(&state, BUDGET).unwrap() == Move { sb: 0, cell: 1 })
                .count();
            wins as f64 / trials as f64
        }

        // weight 0.5 < the +1 bias: the non-corner draw can never overcome it.
        let low = non_corner_win_rate(0.5, 200);
        assert_eq!(low, 0.0, "weight 0.5 can never clear the +1 corner bias, but overrode {low:.3} of the time");

        // weight 8.0: theoretical rate ~38%; keep a generous margin either side.
        let high = non_corner_win_rate(8.0, 200);
        assert!(high > 0.15, "weight 8.0 rarely overrode the corner bias: {high}");
        assert!(high < 0.65, "weight 8.0 overrode far more than expected (~38%): {high}");
    }

    // ── Head-to-head strength table ──
    //
    // Not exhaustive (the 8-block catalog admits far more combinations); this
    // exercises one representative of each node type and checks only robust,
    // generous-margin relations. The table itself is printed with `println!`
    // (visible with `cargo test -- --nocapture`) so its shape can be read by
    // a human, not just asserted on.

    const H2H_BUDGET: Duration = Duration::from_millis(300);
    const H2H_SEEDS: u64 = 5;

    /// Like `play_game`, but returns the winner (`None` for a draw) instead of
    /// the move list — this test cares about outcomes, not legality (already
    /// covered by `play_game`'s own `assert_legal` on every other test).
    fn play_to_result(x: IrModel, o: IrModel, seed: u64) -> Option<Player> {
        let mut ax = agent(x, seed);
        let mut ao = agent(o, seed + 1);
        let mut state = GameState::initial();
        while game_result(&state).is_none() {
            let a = if state.turn == Player::X { &mut ax } else { &mut ao };
            let mv = a.next_move(&state, H2H_BUDGET).unwrap();
            state = apply_move(&state, mv);
        }
        match game_result(&state) {
            Some(SubBoardResult::X) => Some(Player::X),
            Some(SubBoardResult::O) => Some(Player::O),
            _ => None,
        }
    }

    #[derive(Default, Clone, Copy)]
    struct Tally {
        wins: u32,
        losses: u32,
        draws: u32,
    }

    #[test]
    fn head_to_head_strength_table() {
        let models: Vec<(&str, IrModel)> = vec![
            ("random", single(IrNodeKind::RandomMove)),
            ("mc50", single(IrNodeKind::FlatMonteCarlo { playouts: 50 })),
            ("mm1", single(IrNodeKind::Minimax { depth: 1 })),
            ("mm3", single(IrNodeKind::Minimax { depth: 3 })),
            ("guard_random", win_or_block_over(IrNodeKind::RandomMove)),
            ("center", scored(vec![("c", IrNodeKind::PreferCenter { weight: 1.0 })])),
            (
                "corner_noisy",
                scored(vec![
                    ("k", IrNodeKind::PreferCorner { weight: 1.0 }),
                    ("n", IrNodeKind::RandomNoise { weight: 2.0 }),
                ]),
            ),
        ];
        let n = models.len();
        let mut standings = vec![Tally::default(); n];
        // pairwise[i][j]: i's record specifically against j (both colors pooled).
        let mut pairwise = vec![vec![Tally::default(); n]; n];

        for i in 0..n {
            for j in 0..n {
                if i == j {
                    continue;
                }
                for s in 0..H2H_SEEDS {
                    let seed = (i as u64) * 1000 + (j as u64) * 10 + s;
                    match play_to_result(models[i].1.clone(), models[j].1.clone(), seed) {
                        Some(Player::X) => {
                            standings[i].wins += 1;
                            standings[j].losses += 1;
                            pairwise[i][j].wins += 1;
                            pairwise[j][i].losses += 1;
                        }
                        Some(Player::O) => {
                            standings[j].wins += 1;
                            standings[i].losses += 1;
                            pairwise[j][i].wins += 1;
                            pairwise[i][j].losses += 1;
                        }
                        None => {
                            standings[i].draws += 1;
                            standings[j].draws += 1;
                            pairwise[i][j].draws += 1;
                            pairwise[j][i].draws += 1;
                        }
                    }
                }
            }
        }

        println!("\n=== Head-to-head standings ({} games per model, {n} models) ===", (n as u64 - 1) * H2H_SEEDS * 2);
        println!("{:<14} {:>4} {:>4} {:>4} {:>7}", "model", "W", "L", "D", "win%");
        for (idx, (name, _)) in models.iter().enumerate() {
            let t = standings[idx];
            let played = t.wins + t.losses + t.draws;
            println!("{:<14} {:>4} {:>4} {:>4} {:>6.1}%", name, t.wins, t.losses, t.draws, 100.0 * t.wins as f64 / played.max(1) as f64);
        }

        let idx_of = |name: &str| models.iter().position(|(n, _)| *n == name).unwrap();
        let assert_beats = |winner: &str, loser: &str, min_win_rate: f64| {
            let t = pairwise[idx_of(winner)][idx_of(loser)];
            let decisive = t.wins + t.losses;
            assert!(decisive > 0, "{winner} vs {loser} never had a decisive game");
            let rate = t.wins as f64 / decisive as f64;
            assert!(
                rate >= min_win_rate,
                "{winner} only beat {loser} in {}/{decisive} decisive games ({:.0}%), wanted >= {:.0}%",
                t.wins, rate * 100.0, min_win_rate * 100.0,
            );
        };
        // Robust, generous-margin relations only — see module header for exact
        // semantics. `center` (best_scored[prefer_center] alone) is checked
        // separately in `center_vs_random_larger_sample`, below: this table's
        // 10 games per pairing is too small a sample to trust it on.
        assert_beats("mm3", "random", 0.7);
        assert_beats("mc50", "random", 0.6);
        assert_beats("guard_random", "random", 0.6);
    }

    /// `center` (best_scored[prefer_center] alone) has no blocking, no threat
    /// awareness, and ties to the first legal move whenever no center cell is
    /// open — it is a materially weaker heuristic than the other models in
    /// `head_to_head_strength_table`. Its 10-game sample there (4W-6L vs
    /// `random`) does not clear the bar; this dedicated, larger, but still
    /// cheap (no minimax/MC — both models are O(legal moves) per turn) sample
    /// checks what its real win rate against `random` is, with a wide margin
    /// either side so the assertion tracks reality rather than a hope.
    #[test]
    fn center_vs_random_larger_sample() {
        let center = scored(vec![("c", IrNodeKind::PreferCenter { weight: 1.0 })]);
        let random = single(IrNodeKind::RandomMove);
        const TRIALS: u64 = 200;
        let mut wins = 0u32;
        let mut losses = 0u32;
        let mut draws = 0u32;
        for s in 0..TRIALS {
            match play_to_result(center.clone(), random.clone(), s) {
                Some(Player::X) => wins += 1,
                Some(Player::O) => losses += 1,
                None => draws += 1,
            }
        }
        println!("center vs random over {TRIALS} games (center always X): {wins}W {losses}L {draws}D");
        // A simple "prefer the center cell" heuristic is not expected to be
        // dramatically better OR worse than uniform random play (neither
        // blocks nor sees threats) — assert it stays roughly comparable
        // rather than claiming an advantage the earlier 10-game sample did
        // not support.
        let rate = wins as f64 / TRIALS as f64;
        assert!(rate > 0.30 && rate < 0.70, "center's win rate vs random was {rate:.2}, far from roughly comparable");
    }

    // ═══════════════════════════════════════════════════════════════════════
    // Part C — IR v2: sensors, logic, rule, actions (openspec change
    // `ai-visual-builder`). Same white-box approach as Part B: `condition_of`
    // constructs an `Interpreter` directly and calls the private `condition`
    // method.
    // ═══════════════════════════════════════════════════════════════════════

    fn condition_of(model: &IrModel, node_id: &str, state: &GameState) -> bool {
        let mut rng = StdRng::seed_from_u64(1);
        let mut interp = Interpreter { model, rng: &mut rng, deadline_at: Instant::now() + BUDGET };
        interp.condition(node_id, state, 0).unwrap()
    }

    /// `if_then_else(test, then, otherwise?)`, all wired with the standard port names.
    fn if_then_else(test: IrNodeKind, then: IrNodeKind, otherwise: Option<IrNodeKind>) -> IrModel {
        let mut nodes = vec![node("root", IrNodeKind::IfThenElse), node("test", test), node("then", then)];
        let mut edges = vec![edge("test", "root", "test"), edge("then", "root", "then")];
        if let Some(o) = otherwise {
            nodes.push(node("otherwise", o));
            edges.push(edge("otherwise", "root", "otherwise"));
        }
        model("root", nodes, edges)
    }

    // ── Sensors ──

    #[test]
    fn cell_is_empty_reflects_legal_moves_not_raw_cells() {
        let mut state = GameState::initial();
        state.active_sb = Some(0);
        state.sb[0].cells[3] = Some(Player::X);
        assert!(
            !condition_of(&single(IrNodeKind::CellIsEmpty { cell: 3 }), "a", &state),
            "cell 3 is occupied in the forced sub-board"
        );
        assert!(
            condition_of(&single(IrNodeKind::CellIsEmpty { cell: 5 }), "a", &state),
            "cell 5 is still empty in the forced sub-board"
        );
    }

    #[test]
    fn cell_is_empty_true_under_free_choice_if_any_playable_board_has_that_cell_open() {
        let mut state = GameState::initial();
        // Fill cell 4 in sub-boards 0..8; only sub-board 8's cell 4 stays open.
        for sb in 0..8 {
            state.sb[sb].cells[4] = Some(Player::X);
        }
        state.active_sb = None;
        assert!(condition_of(&single(IrNodeKind::CellIsEmpty { cell: 4 }), "a", &state));
    }

    /// Active sub-board 0 has 2 X marks, 1 O mark, 6 empty cells; sub-board 1
    /// is won by X, sub-board 2 by O, sub-board 3 is a draw (counts for
    /// neither). Turn is X, so `me = X`, `opp = O`.
    fn count_check_fixture() -> GameState {
        let mut state = GameState::initial();
        state.sb[0].cells[0] = Some(Player::X);
        state.sb[0].cells[1] = Some(Player::X);
        state.sb[0].cells[2] = Some(Player::O);
        state.sb[1].winner = Some(SubBoardResult::X);
        state.sb[2].winner = Some(SubBoardResult::O);
        state.sb[3].winner = Some(SubBoardResult::Draw);
        state.turn = Player::X;
        state.active_sb = Some(0);
        state
    }

    #[test]
    fn count_check_counts_moves_played_and_sub_board_ownership_draw_counts_for_neither() {
        let state = count_check_fixture();
        assert!(condition_of(
            &single(IrNodeKind::CountCheck { counter: IrCounter::MovesPlayed, comparison: IrComparison::Eq, value: 3 }),
            "a",
            &state
        ));
        assert!(condition_of(
            &single(IrNodeKind::CountCheck { counter: IrCounter::MySubBoards, comparison: IrComparison::Eq, value: 1 }),
            "a",
            &state
        ));
        assert!(condition_of(
            &single(IrNodeKind::CountCheck {
                counter: IrCounter::OpponentSubBoards,
                comparison: IrComparison::Eq,
                value: 1
            }),
            "a",
            &state
        ));
        // The drawn sub-board (3) must not be counted for either side.
        assert!(!condition_of(
            &single(IrNodeKind::CountCheck { counter: IrCounter::MySubBoards, comparison: IrComparison::Eq, value: 2 }),
            "a",
            &state
        ));
    }

    #[test]
    fn count_check_in_board_counters_scope_to_the_active_sub_board_when_forced() {
        let state = count_check_fixture(); // active_sb: Some(0)
        assert!(condition_of(
            &single(IrNodeKind::CountCheck { counter: IrCounter::MyMarksInBoard, comparison: IrComparison::Eq, value: 2 }),
            "a",
            &state
        ));
        assert!(condition_of(
            &single(IrNodeKind::CountCheck {
                counter: IrCounter::OpponentMarksInBoard,
                comparison: IrComparison::Eq,
                value: 1
            }),
            "a",
            &state
        ));
        assert!(condition_of(
            &single(IrNodeKind::CountCheck { counter: IrCounter::EmptyCellsInBoard, comparison: IrComparison::Eq, value: 6 }),
            "a",
            &state
        ));
    }

    #[test]
    fn count_check_in_board_counters_scope_to_all_81_cells_when_free() {
        let mut state = count_check_fixture();
        state.active_sb = None;
        assert!(condition_of(
            &single(IrNodeKind::CountCheck { counter: IrCounter::MyMarksInBoard, comparison: IrComparison::Eq, value: 2 }),
            "a",
            &state
        ));
        assert!(condition_of(
            &single(IrNodeKind::CountCheck {
                counter: IrCounter::OpponentMarksInBoard,
                comparison: IrComparison::Eq,
                value: 1
            }),
            "a",
            &state
        ));
        assert!(condition_of(
            &single(IrNodeKind::CountCheck { counter: IrCounter::EmptyCellsInBoard, comparison: IrComparison::Eq, value: 78 }),
            "a",
            &state
        ));
    }

    #[test]
    fn count_check_every_comparison_operator() {
        let state = count_check_fixture(); // moves_played == 3
        let check = |comparison: IrComparison, value: u32, expected: bool| {
            let m = single(IrNodeKind::CountCheck { counter: IrCounter::MovesPlayed, comparison, value });
            assert_eq!(condition_of(&m, "a", &state), expected, "{comparison:?} {value}");
        };
        check(IrComparison::Eq, 3, true);
        check(IrComparison::Eq, 4, false);
        check(IrComparison::Neq, 4, true);
        check(IrComparison::Neq, 3, false);
        check(IrComparison::Gt, 2, true);
        check(IrComparison::Gt, 3, false);
        check(IrComparison::Gte, 3, true);
        check(IrComparison::Gte, 4, false);
        check(IrComparison::Lt, 4, true);
        check(IrComparison::Lt, 3, false);
        check(IrComparison::Lte, 3, true);
        check(IrComparison::Lte, 2, false);
    }

    #[test]
    fn can_win_now_true_iff_a_legal_move_wins_the_whole_game() {
        assert!(condition_of(&single(IrNodeKind::CanWinNow), "a", &winning_state()));
        assert!(!condition_of(&single(IrNodeKind::CanWinNow), "a", &GameState::initial()));
    }

    #[test]
    fn opponent_can_win_now_true_iff_some_move_of_ours_hands_the_opponent_a_win() {
        assert!(condition_of(&single(IrNodeKind::OpponentCanWinNow), "a", &threat_state()));
        assert!(!condition_of(&single(IrNodeKind::OpponentCanWinNow), "a", &GameState::initial()));
    }

    // ── Logic ──

    #[test]
    fn all_of_true_only_when_every_input_is_true() {
        let m = model(
            "root",
            vec![
                node("root", IrNodeKind::AllOf),
                node("c1", IrNodeKind::CellIsEmpty { cell: 0 }),
                node("c2", IrNodeKind::CellIsEmpty { cell: 1 }),
            ],
            vec![edge("c1", "root", "conditions"), edge("c2", "root", "conditions")],
        );
        assert!(condition_of(&m, "root", &GameState::initial()));

        let m_mixed = model(
            "root",
            vec![
                node("root", IrNodeKind::AllOf),
                node("c1", IrNodeKind::CellIsEmpty { cell: 0 }),
                node("c2", IrNodeKind::CanWinNow),
            ],
            vec![edge("c1", "root", "conditions"), edge("c2", "root", "conditions")],
        );
        assert!(!condition_of(&m_mixed, "root", &GameState::initial()));
    }

    #[test]
    fn any_of_false_only_when_every_input_is_false() {
        let m = model(
            "root",
            vec![
                node("root", IrNodeKind::AnyOf),
                node("c1", IrNodeKind::CanWinNow),
                node("c2", IrNodeKind::OpponentCanWinNow),
            ],
            vec![edge("c1", "root", "conditions"), edge("c2", "root", "conditions")],
        );
        assert!(!condition_of(&m, "root", &GameState::initial()));

        let m_mixed = model(
            "root",
            vec![
                node("root", IrNodeKind::AnyOf),
                node("c1", IrNodeKind::CanWinNow),
                node("c2", IrNodeKind::CellIsEmpty { cell: 0 }),
            ],
            vec![edge("c1", "root", "conditions"), edge("c2", "root", "conditions")],
        );
        assert!(condition_of(&m_mixed, "root", &GameState::initial()));
    }

    #[test]
    fn not_this_negates_its_input() {
        let m = model(
            "root",
            vec![node("root", IrNodeKind::NotThis), node("c", IrNodeKind::CanWinNow)],
            vec![edge("c", "root", "condition")],
        );
        assert!(condition_of(&m, "root", &GameState::initial())); // can_win_now false -> not_this true
        assert!(!condition_of(&m, "root", &winning_state())); // can_win_now true -> not_this false
    }

    /// `bad` is a selector-output node: if `all_of` evaluated it as a
    /// condition, `Interpreter::condition` would return `WrongNodeType` and
    /// `.unwrap()` below would panic. Reaching `Ok(false)` proves the second
    /// input was never evaluated once the first settled the AND to false.
    #[test]
    fn all_of_short_circuits_and_never_evaluates_later_inputs_once_false() {
        let m = model(
            "root",
            vec![
                node("root", IrNodeKind::AllOf),
                node("false_cond", IrNodeKind::CanWinNow),
                node("bad", IrNodeKind::RandomMove),
            ],
            vec![edge("false_cond", "root", "conditions"), edge("bad", "root", "conditions")],
        );
        let mut rng = StdRng::seed_from_u64(1);
        let mut interp = Interpreter { model: &m, rng: &mut rng, deadline_at: Instant::now() + BUDGET };
        assert_eq!(interp.condition("root", &GameState::initial(), 0).unwrap(), false);
    }

    /// Same short-circuit guarantee for `any_of`, mirrored for `true`.
    #[test]
    fn any_of_short_circuits_and_never_evaluates_later_inputs_once_true() {
        let m = model(
            "root",
            vec![
                node("root", IrNodeKind::AnyOf),
                node("true_cond", IrNodeKind::CellIsEmpty { cell: 0 }),
                node("bad", IrNodeKind::RandomMove),
            ],
            vec![edge("true_cond", "root", "conditions"), edge("bad", "root", "conditions")],
        );
        let mut rng = StdRng::seed_from_u64(1);
        let mut interp = Interpreter { model: &m, rng: &mut rng, deadline_at: Instant::now() + BUDGET };
        assert_eq!(interp.condition("root", &GameState::initial(), 0).unwrap(), true);
    }

    // ── Rule: if_then_else ──

    #[test]
    fn if_then_else_takes_the_then_branch_when_test_is_true() {
        let state = winning_state();
        let m = if_then_else(IrNodeKind::CanWinNow, IrNodeKind::Minimax { depth: 2 }, Some(IrNodeKind::RandomMove));
        assert_eq!(m.validate(), Ok(()));
        let mv = agent(m, 1).next_move(&state, BUDGET).unwrap();
        assert_eq!(mv, Move { sb: 0, cell: 2 });
    }

    #[test]
    fn if_then_else_takes_the_otherwise_branch_when_test_is_false_and_connected() {
        let state = GameState::initial();
        let m = if_then_else(IrNodeKind::CanWinNow, IrNodeKind::Minimax { depth: 1 }, Some(IrNodeKind::PlayCenter));
        assert_eq!(m.validate(), Ok(()));
        let mv = agent(m, 1).next_move(&state, BUDGET).unwrap();
        assert_eq!(mv, Move { sb: 0, cell: 4 });
    }

    #[test]
    fn if_then_else_falls_back_to_a_random_legal_move_when_otherwise_is_unconnected() {
        let state = GameState::initial();
        let m = if_then_else(IrNodeKind::CanWinNow, IrNodeKind::Minimax { depth: 1 }, None);
        assert_eq!(m.validate(), Ok(())); // `otherwise` optional: 0 edges is valid.
        for seed in 0..10 {
            let mv = agent(m.clone(), seed).next_move(&state, BUDGET).unwrap();
            assert_legal(&state, mv);
        }
    }

    // ── Actions ──

    #[test]
    fn play_center_picks_cell_4_when_legal() {
        let mv = agent(single(IrNodeKind::PlayCenter), 1).next_move(&GameState::initial(), BUDGET).unwrap();
        assert_eq!(mv, Move { sb: 0, cell: 4 });
    }

    #[test]
    fn play_center_falls_back_to_a_legal_move_when_cell_4_is_taken_in_the_forced_board() {
        let mut state = GameState::initial();
        state.active_sb = Some(0);
        state.sb[0].cells[4] = Some(Player::X);
        for seed in 0..10 {
            let mv = agent(single(IrNodeKind::PlayCenter), seed).next_move(&state, BUDGET).unwrap();
            assert_legal(&state, mv);
            assert_ne!(mv.cell, 4);
        }
    }

    #[test]
    fn play_corner_picks_a_corner_cell_when_legal() {
        let mv = agent(single(IrNodeKind::PlayCorner), 1).next_move(&GameState::initial(), BUDGET).unwrap();
        assert_eq!(mv, Move { sb: 0, cell: 0 }); // first corner in legal_moves order
    }

    #[test]
    fn play_corner_falls_back_to_a_legal_move_when_no_corner_is_legal_in_the_forced_board() {
        let mut state = GameState::initial();
        state.active_sb = Some(0);
        for &c in &CORNER_CELLS {
            state.sb[0].cells[c] = Some(Player::X);
        }
        for seed in 0..10 {
            let mv = agent(single(IrNodeKind::PlayCorner), seed).next_move(&state, BUDGET).unwrap();
            assert_legal(&state, mv);
            assert!(!CORNER_CELLS.contains(&mv.cell));
        }
    }

    #[test]
    fn play_cell_picks_the_exact_cell_when_legal() {
        let mv = agent(single(IrNodeKind::PlayCell { cell: 7 }), 1).next_move(&GameState::initial(), BUDGET).unwrap();
        assert_eq!(mv, Move { sb: 0, cell: 7 });
    }

    #[test]
    fn play_cell_falls_back_to_a_legal_move_when_the_target_cell_is_taken_in_the_forced_board() {
        let mut state = GameState::initial();
        state.active_sb = Some(0);
        state.sb[0].cells[4] = Some(Player::X);
        for seed in 0..10 {
            let mv = agent(single(IrNodeKind::PlayCell { cell: 4 }), seed).next_move(&state, BUDGET).unwrap();
            assert_legal(&state, mv);
            assert_ne!(mv.cell, 4);
        }
    }

    // ── Composition / whole-game and safety guards ──

    /// Exercises sensors, logic, rule and actions together: take an immediate
    /// win or stall for a long game via a move count sensor by playing the
    /// center; otherwise guard against a hand-me-down loss with `win_or_block`
    /// when threatened, else play a corner.
    fn rule_model() -> IrModel {
        IrModel {
            version: IR_VERSION,
            name: "rule".into(),
            signed_by: None,
            root: "outer".into(),
            nodes: vec![
                node("outer", IrNodeKind::IfThenElse),
                node("test1", IrNodeKind::AnyOf),
                node("can_win", IrNodeKind::CanWinNow),
                node(
                    "many_moves",
                    IrNodeKind::CountCheck { counter: IrCounter::MovesPlayed, comparison: IrComparison::Gte, value: 40 },
                ),
                node("then1", IrNodeKind::PlayCenter),
                node("inner", IrNodeKind::IfThenElse),
                node("test2", IrNodeKind::OpponentCanWinNow),
                node("guard", IrNodeKind::WinOrBlock),
                node("fb", IrNodeKind::RandomMove),
                node("corner", IrNodeKind::PlayCorner),
            ],
            edges: vec![
                edge("test1", "outer", "test"),
                edge("can_win", "test1", "conditions"),
                edge("many_moves", "test1", "conditions"),
                edge("then1", "outer", "then"),
                edge("inner", "outer", "otherwise"),
                edge("test2", "inner", "test"),
                edge("guard", "inner", "then"),
                edge("fb", "guard", "fallback"),
                edge("corner", "inner", "otherwise"),
            ],
        }
    }

    #[test]
    fn rule_model_always_returns_a_legal_move_across_a_full_self_play_game() {
        let m = rule_model();
        assert_eq!(m.validate(), Ok(()));
        for seed in 0..5 {
            // `play_game` asserts every single move's legality internally.
            let moves = play_game(m.clone(), m.clone(), seed);
            assert!(!moves.is_empty() && moves.len() <= 81);
        }
    }

    #[test]
    fn deeply_nested_condition_chain_terminates_and_returns_a_legal_move() {
        // 20 nested `not_this` wrapping a leaf sensor, feeding `if_then_else`.
        const CHAIN_LEN: usize = 20;
        let mut nodes = vec![node("root", IrNodeKind::IfThenElse)];
        let mut edges = vec![];
        for i in 0..CHAIN_LEN {
            nodes.push(node(&format!("n{i}"), IrNodeKind::NotThis));
            let child = if i == CHAIN_LEN - 1 { "leaf".to_string() } else { format!("n{}", i + 1) };
            edges.push(edge(&child, &format!("n{i}"), "condition"));
        }
        nodes.push(node("leaf", IrNodeKind::CanWinNow));
        nodes.push(node("then", IrNodeKind::PlayCenter));
        nodes.push(node("otherwise", IrNodeKind::PlayCorner));
        edges.push(edge("n0", "root", "test"));
        edges.push(edge("then", "root", "then"));
        edges.push(edge("otherwise", "root", "otherwise"));
        let m = model("root", nodes, edges);
        assert_eq!(m.validate(), Ok(()));

        let state = GameState::initial();
        let mv = agent(m, 1).next_move(&state, BUDGET).unwrap();
        assert_legal(&state, mv);
    }

    /// Adversarial: an unvalidated cycle through `all_of` conditions. Must hit
    /// the depth cap (never panic, never hang) and `choose_move` must still
    /// fall back to a legal move.
    #[test]
    fn cyclic_condition_graph_hits_the_depth_limit_and_falls_back() {
        let m = model(
            "root",
            vec![
                node("root", IrNodeKind::IfThenElse),
                node("a", IrNodeKind::AllOf),
                node("b", IrNodeKind::AllOf),
                node("then", IrNodeKind::PlayCenter),
            ],
            vec![
                edge("a", "root", "test"),
                edge("then", "root", "then"),
                edge("b", "a", "conditions"),
                edge("a", "b", "conditions"),
            ],
        );
        let state = GameState::initial();

        let mut rng = StdRng::seed_from_u64(1);
        let mut interp = Interpreter { model: &m, rng: &mut rng, deadline_at: Instant::now() + BUDGET };
        assert!(matches!(interp.condition("a", &state, 0), Err(EvalError::DepthExceeded)));

        let mv = choose_move(&m, &mut rng, &state, BUDGET).unwrap();
        assert_legal(&state, mv);
    }
}
