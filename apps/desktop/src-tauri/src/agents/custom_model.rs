//! Interpreter for custom AI models built in the visual AI Builder (openspec
//! changes `ai-engineer-mvp`, design Decision 3, and
//! `ai-builder-glass-box-strategy`) and the `CustomModelAgent` that plugs it
//! into the existing `Agent` trait.
//!
//! The IR (see `ir.rs`) is a small DAG rooted at a *selector* node (a
//! Decider). A custom model never delegates its decision to a built-in agent:
//! every evaluation, check and look-ahead comes from blocks wired on the
//! canvas. The interpreter has one entry point per IR port type:
//! `select` (Decider → move), `condition` (Question → bool), `score`
//! (Move Scorer → number for one candidate move), `check` (Move Check → bool
//! for one candidate move) and `evaluate` (Evaluator → number for a position).
//! Every entry consumes node budget and checks `MAX_EVAL_DEPTH` on each node.
//!
//! The move is a pure function of the IR, the position and the game seed
//! (openspec change `deterministic-model-budgets`): the search stops after
//! `NODE_BUDGET` units of work, never because of the clock, and the random
//! blocks draw from a generator seeded with the game seed and the number of
//! moves already played. The one exception is the safety cap, see below.
//!
//! Guarantees of `CustomModelAgent::next_move`:
//! - never panics and never returns an illegal move: any evaluation failure
//!   (depth limit, exhausted budget, malformed graph) falls back to the move of
//!   the deepest completed search level, or to a random legal move;
//! - `min(deadline, MOVE_TIMEOUT)` is a safety cap for slow machines, enforced
//!   cooperatively (checked on every node entry), so a move may overshoot
//!   slightly but cannot run away. A move it cuts is flagged `timed_out`,
//!   because it may differ from one machine to another;
//! - node recursion depth is capped at `MAX_EVAL_DEPTH`; game-tree depth is
//!   bounded by the number of reply blocks wired in the graph.
//!
//! `me` is the player to move at the root decision (`state.turn` when
//! `choose_move` is called). Every Evaluator scores from `me`'s side.
//!
//! Deciders:
//! - `random_move`: a uniformly random legal move.
//! - `best_scored`: the highest total of its Move Scorers; ties go to the
//!   first move in `legal_moves` order, so a model without randomness is
//!   deterministic.
//! - `if_then_else`: evaluates `test`; on true follows `then`, on false
//!   `otherwise` when connected, else a uniformly random legal move.
//! - `play_center` / `play_corner` / `play_cell`: the first legal move with
//!   that cell in `legal_moves` order, else a uniformly random legal move.
//! - `priority_list` (Sieve): starts from all legal moves and applies
//!   `rule_1`..`rule_6` in order; a rule that at least one candidate passes
//!   narrows the candidates to those passing it, a rule nobody passes is
//!   skipped. Then plays the best total of the `tiebreak` Move Scorers (first
//!   in legal order on ties), or a uniformly random candidate when no
//!   tie-break is connected.
//!
//! Questions (`condition`): `cell_is_empty { cell }` (some legal move has that
//! cell), `count_check` (see `IrCounter` in `ir.rs`), `can_win_now` (some
//! legal move wins the game), `opponent_can_win_now` (after some move of ours
//! the opponent could win the game), `i_have_free_move` (the player to move
//! may play in any live sub-board), `can_win_board_now` (some legal move wins
//! a sub-board for the player to move), and the short-circuiting logic blocks
//! `all_of` / `any_of` / `not_this`.
//!
//! Move Scorers (`score`, one candidate `mv` in state `s`, `s'` = after `mv`):
//! - `prefer_center` / `prefer_corner`: `weight` for cell 4 / cells 0,2,6,8;
//!   `random_noise`: uniform in `[0, weight)`.
//! - `after_my_move`: its Evaluator's value on `s'`.
//! - `score_if`: `weight` when its Move Check is true, else 0.
//! - `squeeze`: 0 if `s'` is finished; else `weight × (1 − safe / |R|)` over
//!   the opponent's replies `R` in `s'`, where a reply is safe when afterwards
//!   `me` has neither a free move nor a move that wins a sub-board.
//! - `board_value`: `weight × units / 10`, units = spot value of `mv.sb`
//!   (center 3, corner 2, edge 1), +2 if a macro line through it has one other
//!   sub-board won by `me` and the third live, +4 if a line has both others won
//!   by `me`, +2 if a line has both others won by the opponent.
//!
//! Move Checks (`check`): `move_wins_game`, `move_wins_board`,
//! `move_blocks_board` (fills the empty third cell of an opponent two-in-a-row
//! in `mv.sb`), `move_gives_free_move`, `move_sends_to_board_threat`,
//! `move_sends_to_game_threat` (the last three about the opponent in a
//! non-finished `s'`), `move_board_is { spot }` (spot of `mv.sb`),
//! `move_sends_to { spot }` (spot of `mv.cell`), and `move_all_of` /
//! `move_any_of` / `move_not`.
//!
//! Evaluators (`evaluate`): leaves are `units × points`. Every leaf except
//! `eval_game_over` and `eval_rollouts` is 0 on a finished position, so
//! `eval_sum(eval_game_over 10000, …)` is exactly ±10000 / 0 at terminals.
//! `eval_game_over` (+1 won, −1 lost), `eval_boards_won`, `eval_two_in_row`
//! and `eval_centers` (live sub-boards only), `eval_meta_lines` (macro lines
//! with two sub-boards won and the third live), `eval_key_boards` (spot value
//! of won sub-boards), `eval_tempo` (free move 1 + sub-board win available 2
//! for the player to move, negated when that is the opponent), and
//! `eval_rollouts` ((wins − losses) / playouts over uniformly random games,
//! reusing `flat_mc::rollout`). `eval_sum` adds its inputs.
//!
//! Search blocks (design D3): `their_best_reply` / `my_best_reply` return the
//! min / max of their Evaluator over the replies of the side to move (the
//! Evaluator's value on the position itself when it is finished). With
//! `consider = K > 0` the replies are ranked by `quick_look` (or by the
//! chain's leaf Evaluator) — ascending for `their_best_reply`, descending for
//! `my_best_reply`, stable in legal order — and only the first K are searched.
//! `choose_move` runs iterative deepening: at level L, a reply block more than
//! L reply blocks below an `after_my_move` is replaced by its *leaf
//! Evaluator* (the first Evaluator reached through `evaluator` inputs of reply
//! blocks), and the move of the deepest fully completed level is played.
//! Alpha-beta windows are only passed from a reply block to a reply block (any
//! other child is evaluated exactly), and a `best_scored` whose only scorer is
//! an `after_my_move` over a reply block searches each candidate with
//! `alpha = best − ε`, visiting candidates best-first from the previous level.
//! Neither changes the chosen move: the winner is the highest exact score
//! with the lowest legal index.

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

use rand::{rngs::StdRng, Rng, SeedableRng};
use thiserror::Error;

use crate::game::{
    rules::{apply_move, check_board, game_result, legal_moves},
    types::{GameState, Move, Player, SubBoardResult},
};

use super::contract::{Agent, AgentError, AgentMeta, Difficulty};
use super::flat_mc;
use super::ir::{
    find_removed_node_kind, migrate, IrComparison, IrCounter, IrError, IrModel, IrNodeKind, IrSpot, Retired, MAX_NODES, SIEVE_RULE_PORTS,
};

/// Work one move may use: one unit per node evaluated and per rollout move.
/// Part of the engine contract: changing it, or what a unit is, requires
/// bumping `BUDGET_VERSION`. Chosen by benchmark, see design.md of
/// `deterministic-model-budgets`.
pub const NODE_BUDGET: u64 = 500_000;

/// Version of the budget and seeding rules, recorded in replays.
pub const BUDGET_VERSION: u32 = 1;

/// Safety cap on the time of one move, regardless of the caller's deadline.
pub const MOVE_TIMEOUT: Duration = Duration::from_secs(5);

/// Node nesting limit. Equal to the node limit: an acyclic graph can never
/// nest deeper than its node count, so this only trips on unvalidated cycles.
const MAX_EVAL_DEPTH: usize = MAX_NODES;

/// Root-window margin (design D3): candidates are searched with
/// `alpha = best − ROOT_EPSILON`, so a candidate that ties the best is always
/// scored exactly and the legal-order tie rule still applies.
const ROOT_EPSILON: f64 = 1e-9;

const CENTER_CELL: usize = 4;
const CORNER_CELLS: [usize; 4] = [0, 2, 6, 8];
const WIN_LINES: [[usize; 3]; 8] = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
];

// ─── Errors ───────────────────────────────────────────────────────────────────

#[derive(Debug, Error)]
pub enum CustomModelError {
    #[error("invalid model JSON: {0}")]
    Parse(#[from] serde_json::Error),
    #[error("invalid model: {0}")]
    Invalid(#[from] IrError),
    #[error("retired model: {0}")]
    Retired(#[from] Retired),
}

/// Why evaluating the model graph failed; never crosses the agent boundary
/// (the agent falls back to the last completed level or a random legal move).
#[derive(Debug, Error)]
enum EvalError {
    #[error("evaluation depth limit exceeded")]
    DepthExceeded,
    #[error("move node budget exhausted")]
    BudgetExhausted,
    #[error("move time limit reached")]
    Timeout,
    #[error("the game was cancelled")]
    Cancelled,
    #[error("model references missing node {0}")]
    MissingNode(String),
    #[error("node {node} is missing its {port} input")]
    MissingInput { node: String, port: String },
    #[error("node {0} has the wrong output type here")]
    WrongNodeType(String),
    #[error(transparent)]
    Agent(#[from] AgentError),
}

/// Parses raw IR JSON, validates it against the version it declares and
/// migrates it to the current one. Unsigned IR is accepted. A removed
/// black-box kind is reported as `IrError::RemovedNodeKind`, naming the node.
pub fn parse_ir(ir_json: &str) -> Result<IrModel, CustomModelError> {
    let value: serde_json::Value = serde_json::from_str(ir_json)?;
    if let Some(err) = find_removed_node_kind(&value) {
        return Err(err.into());
    }
    let declared: IrModel = serde_json::from_value(value.clone())?;
    declared.validate()?;
    Ok(serde_json::from_value(migrate(value)?)?)
}

// ─── Seeds ────────────────────────────────────────────────────────────────────

/// Derives an independent seed from `parent` (SplitMix64). Seeds have 53 bits,
/// so they survive a round trip through a JavaScript number.
pub fn derive_seed(parent: u64, index: u64) -> u64 {
    let mut z = parent ^ index.wrapping_add(1).wrapping_mul(0x9E37_79B9_7F4A_7C15);
    z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    (z ^ (z >> 31)) >> 11
}

/// A seed nobody chose, for games that need not be reproduced.
pub fn random_seed() -> u64 {
    rand::random::<u64>() >> 11
}

/// Moves already played; distinguishes the generator of every move of a game.
fn moves_played(state: &GameState) -> u64 {
    state.sb.iter().flat_map(|sb| &sb.cells).filter(|cell| cell.is_some()).count() as u64
}

// ─── Agent ────────────────────────────────────────────────────────────────────

/// A chosen move, and whether the safety cap cut its search.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Choice {
    pub mv: Move,
    pub timed_out: bool,
}

pub struct CustomModelAgent {
    meta: AgentMeta,
    model: IrModel,
    /// Seed of the game being played.
    seed: u64,
    cancel: Option<Arc<AtomicBool>>,
}

impl CustomModelAgent {
    /// Validates `model` and wraps it. Unsigned models are accepted (test-play).
    pub fn new(model: IrModel) -> Result<Self, IrError> {
        Self::with_seed(model, random_seed())
    }

    /// Parses raw IR JSON, then validates it.
    pub fn from_json(ir_json: &str) -> Result<Self, CustomModelError> {
        Ok(Self::new(parse_ir(ir_json)?)?)
    }

    /// Like `new`, with the seed of the game to play.
    pub fn with_seed(model: IrModel, seed: u64) -> Result<Self, IrError> {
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
        Ok(Self { meta, model, seed, cancel: None })
    }

    /// Cuts a running search short as soon as `cancel` is set. The move returned
    /// then is legal but meaningless: the caller must check the flag.
    pub fn cancelled_by(mut self, cancel: Arc<AtomicBool>) -> Self {
        self.cancel = Some(cancel);
        self
    }

    pub fn choose(&self, state: &GameState, deadline: Duration) -> Result<Choice, AgentError> {
        choose_move(&self.model, self.seed, state, deadline, self.cancel.as_deref())
    }
}

impl Agent for CustomModelAgent {
    fn meta(&self) -> &AgentMeta {
        &self.meta
    }

    fn next_move(&mut self, state: &GameState, deadline: Duration) -> Result<Move, AgentError> {
        self.choose(state, deadline).map(|choice| choice.mv)
    }
}

/// Runs the model and guarantees a legal result (see module docs). Shared by
/// `CustomModelAgent::next_move` and the stateless `execute_ast_turn` IPC
/// command (`commands.rs`), so the two call paths cannot drift apart.
pub(crate) fn choose_move(
    model: &IrModel,
    game_seed: u64,
    state: &GameState,
    deadline: Duration,
    cancel: Option<&AtomicBool>,
) -> Result<Choice, AgentError> {
    let deadline_at = Instant::now() + deadline.min(MOVE_TIMEOUT);
    let legal = legal_moves(state);
    if legal.is_empty() {
        return Err(AgentError::NoLegalMoves);
    }
    let rng = &mut StdRng::seed_from_u64(derive_seed(game_seed, moves_played(state)));
    let run = run_levels(model, rng, state, NODE_BUDGET, deadline_at, cancel, true);
    Ok(Choice { mv: run.chosen.unwrap_or_else(|| random_move(&legal, rng)), timed_out: run.timed_out })
}

/// Outcome of the iterative-deepening loop. `completed`/`levels` are read by
/// the search tests.
#[cfg_attr(not(test), allow(dead_code))]
struct LevelRun {
    /// Move of the deepest fully completed level, if any level completed.
    chosen: Option<Move>,
    /// Number of fully completed levels.
    completed: usize,
    /// Levels the model needs (its longest reply chain + 1).
    levels: usize,
    /// Units of work used.
    used: u64,
    /// The clock, not the budget, stopped the search.
    timed_out: bool,
}

/// Runs deepening levels 0..=max chain length until `budget` units of work are
/// used, `deadline_at` passes or `cancel` is set.
/// `prune` toggles alpha-beta and root reordering; the chosen move does not
/// depend on it.
fn run_levels(
    model: &IrModel,
    rng: &mut StdRng,
    state: &GameState,
    budget: u64,
    deadline_at: Instant,
    cancel: Option<&AtomicBool>,
    prune: bool,
) -> LevelRun {
    let legal = legal_moves(state);
    // Agents never read `history`; dropping it keeps every search clone small.
    let root = GameState { history: Vec::new(), ..state.clone() };
    let index = GraphIndex::new(model);
    let levels = index.max_chain + 1;
    let mut interpreter = Interpreter {
        index: &index,
        rng,
        budget,
        deadline_at,
        cancel,
        me: state.turn,
        level: 0,
        prune,
        root_order: HashMap::new(),
    };
    let mut run = LevelRun { chosen: None, completed: 0, levels, used: 0, timed_out: false };
    for level in 0..levels {
        interpreter.level = level;
        match interpreter.select(&model.root, &root, 0) {
            Ok(mv) if legal.contains(&mv) => {
                run.chosen = Some(mv);
                run.completed = level + 1;
            }
            stopped => {
                run.timed_out = matches!(stopped, Err(EvalError::Timeout));
                break;
            }
        }
    }
    run.used = budget - interpreter.budget;
    run
}

fn random_move(legal: &[Move], rng: &mut impl Rng) -> Move {
    legal[rng.gen_range(0..legal.len())]
}

// ─── Graph index ──────────────────────────────────────────────────────────────

/// Per-model lookups built once per move: node kinds, inputs by port, the
/// leaf Evaluator of every reply block and the longest reply chain.
struct GraphIndex<'a> {
    kinds: HashMap<&'a str, &'a IrNodeKind>,
    /// node id -> port -> source node ids, in edge order.
    inputs: HashMap<&'a str, HashMap<&'a str, Vec<&'a str>>>,
    leaves: HashMap<&'a str, &'a str>,
    max_chain: usize,
}

impl<'a> GraphIndex<'a> {
    fn new(model: &'a IrModel) -> Self {
        let kinds: HashMap<&str, &IrNodeKind> = model.nodes.iter().map(|n| (n.id.as_str(), &n.kind)).collect();
        let mut inputs: HashMap<&str, HashMap<&str, Vec<&str>>> = HashMap::new();
        for e in &model.edges {
            inputs.entry(e.to.as_str()).or_default().entry(e.to_port.as_str()).or_default().push(e.from.as_str());
        }
        let mut index = Self { kinds, inputs, leaves: HashMap::new(), max_chain: 0 };
        for node in &model.nodes {
            if node.kind.is_reply() {
                if let Some(leaf) = index.resolve_leaf(&node.id) {
                    index.leaves.insert(node.id.as_str(), leaf);
                }
            }
            index.max_chain = index.max_chain.max(index.chain_len(&node.id, 0));
        }
        index
    }

    /// Ids of the nodes wired into `port` of `node_id`, in edge order.
    fn inputs_of(&self, node_id: &str, port: &str) -> &[&'a str] {
        self.inputs.get(node_id).and_then(|ports| ports.get(port)).map_or(&[], Vec::as_slice)
    }

    fn first_input(&self, node_id: &str, port: &str) -> Option<&'a str> {
        self.inputs_of(node_id, port).first().copied()
    }

    /// First non-reply Evaluator reached through `evaluator` inputs. `None` on
    /// a malformed or cyclic graph (bounded by the node limit).
    fn resolve_leaf(&self, reply_id: &str) -> Option<&'a str> {
        let mut current = self.first_input(reply_id, "evaluator")?;
        for _ in 0..MAX_NODES {
            match self.kinds.get(current) {
                Some(kind) if kind.is_reply() => current = self.first_input(current, "evaluator")?,
                Some(_) => return Some(current),
                None => return None,
            }
        }
        None
    }

    /// Longest run of reply blocks below `node_id` through Evaluator inputs.
    fn chain_len(&self, node_id: &str, depth: usize) -> usize {
        if depth > MAX_EVAL_DEPTH {
            return 0;
        }
        let deepest = |ports: &[&str]| {
            ports
                .iter()
                .flat_map(|port| self.inputs_of(node_id, port))
                .map(|child| self.chain_len(child, depth + 1))
                .max()
                .unwrap_or(0)
        };
        match self.kinds.get(node_id) {
            Some(kind) if kind.is_reply() => 1 + deepest(&["evaluator", "quick_look"]),
            Some(IrNodeKind::EvalSum) => deepest(&["evaluators"]),
            Some(IrNodeKind::AfterMyMove) => deepest(&["evaluator"]),
            _ => 0,
        }
    }
}

// ─── Interpreter ──────────────────────────────────────────────────────────────

/// Search context of one `evaluate` call: the chain position of the node
/// (reply blocks above it, counted from `after_my_move`) and the alpha-beta
/// window. `me`, the deepening level and the deadline live on `Interpreter`.
#[derive(Debug, Clone, Copy)]
struct SearchCtx {
    ply: usize,
    alpha: f64,
    beta: f64,
}

impl SearchCtx {
    fn exact(ply: usize) -> Self {
        Self { ply, alpha: f64::NEG_INFINITY, beta: f64::INFINITY }
    }
}

struct Interpreter<'a, 'r> {
    index: &'a GraphIndex<'a>,
    rng: &'r mut StdRng,
    /// Units of work left (see `NODE_BUDGET`).
    budget: u64,
    deadline_at: Instant,
    cancel: Option<&'a AtomicBool>,
    /// The player to move at the root decision.
    me: Player,
    /// Current iterative-deepening level.
    level: usize,
    /// Alpha-beta pruning and root reordering on/off (same chosen move).
    prune: bool,
    /// Candidate order per root-window `best_scored`, best-first from the
    /// previous level. Only affects pruning, never the chosen move.
    root_order: HashMap<String, Vec<Move>>,
}

impl<'a, 'r> Interpreter<'a, 'r> {
    /// Every node entry: one unit of work, within the depth limit.
    fn enter(&mut self, depth: usize) -> Result<(), EvalError> {
        if depth > MAX_EVAL_DEPTH {
            return Err(EvalError::DepthExceeded);
        }
        self.consume(1)
    }

    /// Takes `units` from the budget. The budget goes first: when it runs out
    /// the result is the same on every machine, whatever the clock says.
    fn consume(&mut self, units: u64) -> Result<(), EvalError> {
        self.budget = self.budget.checked_sub(units).ok_or(EvalError::BudgetExhausted)?;
        if Instant::now() >= self.deadline_at {
            return Err(EvalError::Timeout);
        }
        if self.cancel.is_some_and(|c| c.load(Ordering::Relaxed)) {
            return Err(EvalError::Cancelled);
        }
        Ok(())
    }

    fn kind(&self, node_id: &str) -> Result<&'a IrNodeKind, EvalError> {
        self.index.kinds.get(node_id).copied().ok_or_else(|| EvalError::MissingNode(node_id.to_string()))
    }

    /// Ids of the nodes wired into `port` of `node_id`, in edge order.
    fn inputs(&self, node_id: &str, port: &str) -> &'a [&'a str] {
        let index: &'a GraphIndex<'a> = self.index;
        index.inputs_of(node_id, port)
    }

    fn input(&self, node_id: &str, port: &str) -> Result<&'a str, EvalError> {
        self.inputs(node_id, port)
            .first()
            .copied()
            .ok_or_else(|| EvalError::MissingInput { node: node_id.to_string(), port: port.to_string() })
    }

    // ── Deciders ──

    fn select(&mut self, node_id: &str, state: &GameState, depth: usize) -> Result<Move, EvalError> {
        self.enter(depth)?;
        match self.kind(node_id)? {
            IrNodeKind::RandomMove => self.random_legal(state),
            IrNodeKind::BestScored => self.best_scored(node_id, state, depth),
            IrNodeKind::IfThenElse => self.if_then_else(node_id, state, depth),
            IrNodeKind::PlayCenter => self.play_filtered(state, |mv| mv.cell == CENTER_CELL),
            IrNodeKind::PlayCorner => self.play_filtered(state, |mv| CORNER_CELLS.contains(&mv.cell)),
            IrNodeKind::PlayCell { cell } => {
                let cell = *cell as usize;
                self.play_filtered(state, move |mv| mv.cell == cell)
            }
            IrNodeKind::PriorityList => self.priority_list(node_id, state, depth),
            _ => Err(EvalError::WrongNodeType(node_id.to_string())),
        }
    }

    fn random_legal(&mut self, state: &GameState) -> Result<Move, EvalError> {
        let legal = legal_moves(state);
        if legal.is_empty() {
            return Err(AgentError::NoLegalMoves.into());
        }
        Ok(random_move(&legal, self.rng))
    }

    /// Evaluates the `test` input, then evaluates `then` (test true) or
    /// `otherwise` (test false) through `select`, so the depth cap and
    /// deadline still apply. `otherwise` is optional: when unconnected on a
    /// false test, falls back to a uniformly random legal move.
    fn if_then_else(&mut self, node_id: &str, state: &GameState, depth: usize) -> Result<Move, EvalError> {
        let test_id = self.input(node_id, "test")?;
        if self.condition(test_id, state, depth + 1)? {
            let then_id = self.input(node_id, "then")?;
            self.select(then_id, state, depth + 1)
        } else {
            match self.inputs(node_id, "otherwise").first().copied() {
                Some(otherwise_id) => self.select(otherwise_id, state, depth + 1),
                None => self.random_legal(state),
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

    fn best_scored(&mut self, node_id: &str, state: &GameState, depth: usize) -> Result<Move, EvalError> {
        let scorers = self.inputs(node_id, "scorers");
        let legal = legal_moves(state);
        if legal.is_empty() {
            return Err(AgentError::NoLegalMoves.into());
        }

        if let [only] = scorers {
            if self.prune && self.is_windowed_after(only)? {
                return self.best_scored_windowed(node_id, only, state, &legal, depth);
            }
        }

        self.argmax(&legal, scorers, state, depth)
    }

    /// Highest total of `scorers` over `candidates`; ties keep the first
    /// candidate (callers pass candidates in legal order).
    fn argmax(&mut self, candidates: &[Move], scorers: &[&str], state: &GameState, depth: usize) -> Result<Move, EvalError> {
        let mut best: Option<(Move, f64)> = None;
        for &mv in candidates {
            let mut total = 0.0;
            for scorer in scorers {
                total += self.score(scorer, state, mv, depth + 1)?;
            }
            if best.is_none_or(|(_, best_total)| total > best_total) {
                best = Some((mv, total));
            }
        }
        best.map(|(mv, _)| mv).ok_or_else(|| AgentError::NoLegalMoves.into())
    }

    /// True when `scorer_id` is an `after_my_move` whose Evaluator is a reply
    /// block, i.e. the root window can prune below it.
    fn is_windowed_after(&self, scorer_id: &str) -> Result<bool, EvalError> {
        if !matches!(self.kind(scorer_id)?, IrNodeKind::AfterMyMove) {
            return Ok(false);
        }
        let evaluator = self.input(scorer_id, "evaluator")?;
        Ok(self.kind(evaluator)?.is_reply())
    }

    /// Root window (design D3): candidates are visited best-first from the
    /// previous level, each searched with `alpha = best − ε`. Fail-low bounds
    /// are always below the best exact score, so the winner is the highest
    /// score with the lowest legal index, exactly as without pruning.
    fn best_scored_windowed(
        &mut self,
        node_id: &str,
        after_id: &str,
        state: &GameState,
        legal: &[Move],
        depth: usize,
    ) -> Result<Move, EvalError> {
        self.enter(depth + 1)?;
        let evaluator = self.input(after_id, "evaluator")?;
        let order = self.root_order.get(node_id).cloned().unwrap_or_else(|| legal.to_vec());
        let mut scored: Vec<(Move, f64)> = Vec::with_capacity(order.len());
        let mut best = f64::NEG_INFINITY;
        for mv in order {
            let ctx = SearchCtx { ply: 1, alpha: best - ROOT_EPSILON, beta: f64::INFINITY };
            let value = self.evaluate(evaluator, &apply_move(state, mv), ctx, depth + 2)?;
            best = best.max(value);
            scored.push((mv, value));
        }

        let winner = legal
            .iter()
            .filter_map(|mv| scored.iter().find(|(m, _)| m == mv).copied())
            .fold(None, |acc: Option<(Move, f64)>, (mv, v)| match acc {
                Some((_, best_v)) if v <= best_v => acc,
                _ => Some((mv, v)),
            });

        scored.sort_by(|a, b| b.1.total_cmp(&a.1));
        self.root_order.insert(node_id.to_string(), scored.into_iter().map(|(mv, _)| mv).collect());
        winner.map(|(mv, _)| mv).ok_or_else(|| AgentError::NoLegalMoves.into())
    }

    /// Sieve: narrow by the connected rules in port order (skip a rule no
    /// candidate passes), then tie-break by Move Scorers or at random.
    fn priority_list(&mut self, node_id: &str, state: &GameState, depth: usize) -> Result<Move, EvalError> {
        let mut candidates = legal_moves(state);
        if candidates.is_empty() {
            return Err(AgentError::NoLegalMoves.into());
        }
        for port in SIEVE_RULE_PORTS {
            let Some(rule) = self.inputs(node_id, port).first().copied() else { continue };
            let mut passing = Vec::with_capacity(candidates.len());
            for &mv in &candidates {
                if self.check(rule, state, mv, depth + 1)? {
                    passing.push(mv);
                }
            }
            if !passing.is_empty() {
                candidates = passing;
            }
        }

        let tiebreak = self.inputs(node_id, "tiebreak");
        if tiebreak.is_empty() {
            return Ok(random_move(&candidates, self.rng));
        }
        self.argmax(&candidates, tiebreak, state, depth)
    }

    // ── Questions ──

    /// Condition-output node evaluator. Checks the deadline and depth cap on
    /// entry to every node and recurses through `depth + 1`.
    fn condition(&mut self, node_id: &str, state: &GameState, depth: usize) -> Result<bool, EvalError> {
        self.enter(depth)?;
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
            IrNodeKind::IHaveFreeMove => Ok(has_free_move(state)),
            IrNodeKind::CanWinBoardNow => Ok(can_win_board(state)),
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
                let input_id = self.input(node_id, "condition")?;
                Ok(!self.condition(input_id, state, depth + 1)?)
            }
            _ => Err(EvalError::WrongNodeType(node_id.to_string())),
        }
    }

    // ── Move Scorers ──

    fn score(&mut self, node_id: &str, state: &GameState, mv: Move, depth: usize) -> Result<f64, EvalError> {
        self.enter(depth)?;
        match self.kind(node_id)? {
            IrNodeKind::PreferCenter { weight } => Ok(if mv.cell == CENTER_CELL { *weight } else { 0.0 }),
            IrNodeKind::PreferCorner { weight } => {
                Ok(if CORNER_CELLS.contains(&mv.cell) { *weight } else { 0.0 })
            }
            IrNodeKind::RandomNoise { weight } => Ok(self.rng.gen::<f64>() * weight),
            IrNodeKind::AfterMyMove => {
                let evaluator = self.input(node_id, "evaluator")?;
                self.evaluate(evaluator, &apply_move(state, mv), SearchCtx::exact(1), depth + 1)
            }
            IrNodeKind::ScoreIf { weight } => {
                let check = self.input(node_id, "check")?;
                Ok(if self.check(check, state, mv, depth + 1)? { *weight } else { 0.0 })
            }
            IrNodeKind::Squeeze { weight } => Ok(weight * squeeze_pressure(&apply_move(state, mv))),
            IrNodeKind::BoardValue { weight } => Ok(weight * board_value_units(state, mv, self.me) / 10.0),
            _ => Err(EvalError::WrongNodeType(node_id.to_string())),
        }
    }

    // ── Move Checks ──

    fn check(&mut self, node_id: &str, state: &GameState, mv: Move, depth: usize) -> Result<bool, EvalError> {
        self.enter(depth)?;
        let me = self.me;
        match self.kind(node_id)? {
            IrNodeKind::MoveWinsGame => Ok(is_win_for(&apply_move(state, mv), me)),
            IrNodeKind::MoveWinsBoard => Ok(wins_board(state, mv, me)),
            IrNodeKind::MoveBlocksBoard => Ok(blocks_board(state, mv, me.opponent())),
            IrNodeKind::MoveGivesFreeMove => Ok(has_free_move(&apply_move(state, mv))),
            IrNodeKind::MoveSendsToBoardThreat => Ok(can_win_board(&apply_move(state, mv))),
            IrNodeKind::MoveSendsToGameThreat => Ok(opponent_can_win(&apply_move(state, mv))),
            IrNodeKind::MoveBoardIs { spot } => Ok(IrSpot::of(mv.sb) == *spot),
            IrNodeKind::MoveSendsTo { spot } => Ok(IrSpot::of(mv.cell) == *spot),
            IrNodeKind::MoveAllOf => {
                for input_id in self.inputs(node_id, "checks") {
                    if !self.check(input_id, state, mv, depth + 1)? {
                        return Ok(false);
                    }
                }
                Ok(true)
            }
            IrNodeKind::MoveAnyOf => {
                for input_id in self.inputs(node_id, "checks") {
                    if self.check(input_id, state, mv, depth + 1)? {
                        return Ok(true);
                    }
                }
                Ok(false)
            }
            IrNodeKind::MoveNot => {
                let input_id = self.input(node_id, "check")?;
                Ok(!self.check(input_id, state, mv, depth + 1)?)
            }
            _ => Err(EvalError::WrongNodeType(node_id.to_string())),
        }
    }

    // ── Evaluators ──

    fn evaluate(&mut self, node_id: &str, state: &GameState, ctx: SearchCtx, depth: usize) -> Result<f64, EvalError> {
        self.enter(depth)?;
        let me = self.me;
        let finished = game_result(state).is_some();
        let leaf = |points: &u32, units: fn(&GameState, Player) -> i32| -> f64 {
            if finished {
                0.0
            } else {
                f64::from(units(state, me)) * f64::from(*points)
            }
        };
        match self.kind(node_id)? {
            IrNodeKind::EvalGameOver { points } => Ok(f64::from(game_over_units(state, me)) * f64::from(*points)),
            IrNodeKind::EvalBoardsWon { points } => Ok(leaf(points, boards_won_units)),
            IrNodeKind::EvalTwoInRow { points } => Ok(leaf(points, two_in_row_units)),
            IrNodeKind::EvalCenters { points } => Ok(leaf(points, centers_units)),
            IrNodeKind::EvalMetaLines { points } => Ok(leaf(points, meta_lines_units)),
            IrNodeKind::EvalKeyBoards { points } => Ok(leaf(points, key_boards_units)),
            IrNodeKind::EvalTempo { points } => Ok(leaf(points, tempo_units)),
            IrNodeKind::EvalRollouts { points, playouts } => {
                let units = if finished {
                    f64::from(game_over_units(state, me))
                } else {
                    let mut total = 0.0;
                    for _ in 0..*playouts {
                        // rollout: 1 win, 0.5 draw, 0 loss -> +1 / 0 / -1.
                        let (score, moves) = flat_mc::rollout(state, me, self.rng);
                        self.consume(u64::from(moves))?;
                        total += 2.0 * f64::from(score) - 1.0;
                    }
                    total / f64::from(*playouts)
                };
                Ok(units * f64::from(*points))
            }
            IrNodeKind::EvalSum => {
                let mut total = 0.0;
                for input_id in self.inputs(node_id, "evaluators") {
                    total += self.evaluate(input_id, state, SearchCtx::exact(ctx.ply), depth + 1)?;
                }
                Ok(total)
            }
            IrNodeKind::TheirBestReply { consider } => self.reply(node_id, true, *consider, state, ctx, depth),
            IrNodeKind::MyBestReply { consider } => self.reply(node_id, false, *consider, state, ctx, depth),
            _ => Err(EvalError::WrongNodeType(node_id.to_string())),
        }
    }

    /// Min (`minimize`) or max of the `evaluator` input over the replies of
    /// the side to move. See the module docs for truncation, top-K and pruning.
    fn reply(
        &mut self,
        node_id: &str,
        minimize: bool,
        consider: u32,
        state: &GameState,
        ctx: SearchCtx,
        depth: usize,
    ) -> Result<f64, EvalError> {
        let child = self.input(node_id, "evaluator")?;
        let child_is_reply = self.kind(child)?.is_reply();
        let child_ply = ctx.ply + 1;
        let pass_window = |alpha: f64, beta: f64| {
            if child_is_reply {
                SearchCtx { ply: child_ply, alpha, beta }
            } else {
                SearchCtx::exact(child_ply)
            }
        };

        if game_result(state).is_some() {
            return self.evaluate(child, state, pass_window(ctx.alpha, ctx.beta), depth + 1);
        }
        if ctx.ply > self.level {
            let leaf = self.index.leaves.get(node_id).copied().ok_or_else(|| EvalError::MissingInput {
                node: node_id.to_string(),
                port: "evaluator".into(),
            })?;
            return self.evaluate(leaf, state, SearchCtx::exact(ctx.ply), depth + 1);
        }

        let mut replies = legal_moves(state);
        let k = consider as usize;
        if k > 0 && k < replies.len() {
            replies = self.top_k(node_id, minimize, k, replies, state, child_ply, depth)?;
        }

        let (mut alpha, mut beta) = (ctx.alpha, ctx.beta);
        let mut best = if minimize { f64::INFINITY } else { f64::NEG_INFINITY };
        for r in replies {
            let value = self.evaluate(child, &apply_move(state, r), pass_window(alpha, beta), depth + 1)?;
            if minimize {
                best = best.min(value);
                if self.prune {
                    if best <= alpha {
                        break;
                    }
                    beta = beta.min(best);
                }
            } else {
                best = best.max(value);
                if self.prune {
                    if best >= beta {
                        break;
                    }
                    alpha = alpha.max(best);
                }
            }
        }
        Ok(best)
    }

    /// The first `k` replies ranked by `quick_look` (or the leaf Evaluator):
    /// ascending when minimizing, descending when maximizing, stable in legal
    /// order on ties.
    #[allow(clippy::too_many_arguments)]
    fn top_k(
        &mut self,
        node_id: &str,
        minimize: bool,
        k: usize,
        replies: Vec<Move>,
        state: &GameState,
        child_ply: usize,
        depth: usize,
    ) -> Result<Vec<Move>, EvalError> {
        let ranker = match self.inputs(node_id, "quick_look").first().copied() {
            Some(quick_look) => quick_look,
            None => self.index.leaves.get(node_id).copied().ok_or_else(|| EvalError::MissingInput {
                node: node_id.to_string(),
                port: "evaluator".into(),
            })?,
        };
        let mut ranked = Vec::with_capacity(replies.len());
        for r in replies {
            let value = self.evaluate(ranker, &apply_move(state, r), SearchCtx::exact(child_ply), depth + 1)?;
            ranked.push((r, value));
        }
        if minimize {
            ranked.sort_by(|a, b| a.1.total_cmp(&b.1));
        } else {
            ranked.sort_by(|a, b| b.1.total_cmp(&a.1));
        }
        Ok(ranked.into_iter().take(k).map(|(r, _)| r).collect())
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

fn owner_of(state: &GameState, sb: usize) -> Option<Player> {
    state.sb[sb].winner.and_then(sub_board_owner)
}

fn is_live(state: &GameState, sb: usize) -> bool {
    state.sb[sb].winner.is_none()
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
        IrCounter::MySubBoards => (0..9).filter(|&i| owner_of(state, i) == Some(me)).count() as u32,
        IrCounter::OpponentSubBoards => (0..9).filter(|&i| owner_of(state, i) == Some(opp)).count() as u32,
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

/// The player to move in a non-finished `state` may play in any live sub-board.
fn has_free_move(state: &GameState) -> bool {
    game_result(state).is_none() && state.active_sb.is_none_or(|i| !is_live(state, i))
}

/// Playing `mv` in `state` wins sub-board `mv.sb` for `player`.
fn wins_board(state: &GameState, mv: Move, player: Player) -> bool {
    let mut cells = state.sb[mv.sb].cells.clone();
    cells[mv.cell] = Some(player);
    check_board(&cells).and_then(sub_board_owner) == Some(player)
}

/// The player to move in a non-finished `state` has a legal move that wins a sub-board.
fn can_win_board(state: &GameState) -> bool {
    game_result(state).is_none() && legal_moves(state).into_iter().any(|mv| wins_board(state, mv, state.turn))
}

/// In `state`, sub-board `mv.sb` has a line with two `opp` marks whose empty
/// third cell is `mv.cell`.
fn blocks_board(state: &GameState, mv: Move, opp: Player) -> bool {
    let cells = &state.sb[mv.sb].cells;
    cells[mv.cell].is_none()
        && WIN_LINES.iter().filter(|line| line.contains(&mv.cell)).any(|line| {
            line.iter().filter(|&&c| c != mv.cell).all(|&c| cells[c] == Some(opp))
        })
}

/// `squeeze` fraction for the position after my candidate move: 0 when it is
/// finished, else `1 − safe / |R|` over the opponent's replies `R`, a reply
/// being safe when afterwards `me` has neither a free move nor a move that
/// wins a sub-board (a reply that ends the game is safe).
fn squeeze_pressure(after: &GameState) -> f64 {
    if game_result(after).is_some() {
        return 0.0;
    }
    let replies = legal_moves(after);
    if replies.is_empty() {
        return 0.0;
    }
    let safe = replies
        .iter()
        .filter(|&&r| {
            // `me` is to move after the reply (or the game is over: safe).
            let next = apply_move(after, r);
            !has_free_move(&next) && !can_win_board(&next)
        })
        .count();
    1.0 - safe as f64 / replies.len() as f64
}

/// Spot value of a macroboard index: center 3, corner 2, edge 1.
fn spot_value(index: usize) -> i32 {
    match IrSpot::of(index) {
        IrSpot::Center => 3,
        IrSpot::Corner => 2,
        IrSpot::Edge => 1,
    }
}

/// `board_value` units of the sub-board `mv.sb` (see module docs).
fn board_value_units(state: &GameState, mv: Move, me: Player) -> f64 {
    let opp = me.opponent();
    let mut units = spot_value(mv.sb);
    let lines = WIN_LINES.iter().filter(|line| line.contains(&mv.sb)).map(|line| {
        let mut others = line.iter().copied().filter(|&i| i != mv.sb);
        let (a, b) = (others.next().unwrap_or(mv.sb), others.next().unwrap_or(mv.sb));
        (a, b)
    });
    let (mut one_mine, mut two_mine, mut two_theirs) = (false, false, false);
    for (a, b) in lines {
        let (oa, ob) = (owner_of(state, a), owner_of(state, b));
        one_mine |= (oa == Some(me) && is_live(state, b)) || (ob == Some(me) && is_live(state, a));
        two_mine |= oa == Some(me) && ob == Some(me);
        two_theirs |= oa == Some(opp) && ob == Some(opp);
    }
    if one_mine {
        units += 2;
    }
    if two_mine {
        units += 4;
    }
    if two_theirs {
        units += 2;
    }
    f64::from(units)
}

// ─── Evaluator units (all from `me`'s side) ───────────────────────────────────

fn game_over_units(state: &GameState, me: Player) -> i32 {
    match game_result(state) {
        Some(result) => match sub_board_owner(result) {
            Some(p) if p == me => 1,
            Some(_) => -1,
            None => 0,
        },
        None => 0,
    }
}

fn boards_won_units(state: &GameState, me: Player) -> i32 {
    (0..9)
        .map(|i| match owner_of(state, i) {
            Some(p) if p == me => 1,
            Some(_) => -1,
            None => 0,
        })
        .sum()
}

fn two_in_row_units(state: &GameState, me: Player) -> i32 {
    let opp = me.opponent();
    let mut units = 0;
    for sb in state.sb.iter().filter(|sb| sb.winner.is_none()) {
        for line in &WIN_LINES {
            let marks = line.map(|c| sb.cells[c]);
            let empty = marks.iter().filter(|m| m.is_none()).count();
            let mine = marks.iter().filter(|&&m| m == Some(me)).count();
            let theirs = marks.iter().filter(|&&m| m == Some(opp)).count();
            if empty == 1 && mine == 2 {
                units += 1;
            } else if empty == 1 && theirs == 2 {
                units -= 1;
            }
        }
    }
    units
}

fn centers_units(state: &GameState, me: Player) -> i32 {
    state
        .sb
        .iter()
        .filter(|sb| sb.winner.is_none())
        .map(|sb| match sb.cells[CENTER_CELL] {
            Some(p) if p == me => 1,
            Some(_) => -1,
            None => 0,
        })
        .sum()
}

fn meta_lines_units(state: &GameState, me: Player) -> i32 {
    let mut units = 0;
    for line in &WIN_LINES {
        let owners = line.map(|i| owner_of(state, i));
        let live = line.iter().filter(|&&i| is_live(state, i)).count();
        if live != 1 {
            continue;
        }
        let mine = owners.iter().filter(|&&o| o == Some(me)).count();
        let theirs = owners.iter().filter(|&&o| o == Some(me.opponent())).count();
        if mine == 2 {
            units += 1;
        } else if theirs == 2 {
            units -= 1;
        }
    }
    units
}

fn key_boards_units(state: &GameState, me: Player) -> i32 {
    (0..9)
        .map(|i| match owner_of(state, i) {
            Some(p) if p == me => spot_value(i),
            Some(_) => -spot_value(i),
            None => 0,
        })
        .sum()
}

fn tempo_units(state: &GameState, me: Player) -> i32 {
    let advantage = i32::from(has_free_move(state)) + 2 * i32::from(can_win_board(state));
    if state.turn == me {
        advantage
    } else {
        -advantage
    }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::agents::ir::{IrEdge, IrNode, IR_VERSION};
    use crate::agents::minimax::{self, MinimaxAgent};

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
        CustomModelAgent::with_seed(model, seed).unwrap()
    }

    const BUDGET: Duration = Duration::from_secs(2);

    /// Runs `f` against a white-box interpreter over `model`, with `me` =
    /// `state.turn` and every deepening level enabled.
    fn with_interp<T>(model: &IrModel, state: &GameState, f: impl FnOnce(&mut Interpreter<'_, '_>) -> T) -> T {
        let index = GraphIndex::new(model);
        let mut rng = StdRng::seed_from_u64(1);
        let mut interp = Interpreter {
            index: &index,
            rng: &mut rng,
            budget: u64::MAX,
            deadline_at: Instant::now() + BUDGET,
            cancel: None,
            me: state.turn,
            level: usize::MAX,
            prune: true,
            root_order: HashMap::new(),
        };
        f(&mut interp)
    }

    // ── Glass-box builders ──

    /// Evaluator leaves of the built-in Hard heuristic, as (id, kind).
    fn hard_eval() -> Vec<(&'static str, IrNodeKind)> {
        vec![
            ("e_over", IrNodeKind::EvalGameOver { points: 10_000 }),
            ("e_won", IrNodeKind::EvalBoardsWon { points: 100 }),
            ("e_two", IrNodeKind::EvalTwoInRow { points: 10 }),
            ("e_center", IrNodeKind::EvalCenters { points: 5 }),
        ]
    }

    /// `best_scored <- after_my_move <- (their/my alternating, `replies` blocks)
    /// <- eval_sum(leaves)`, every reply block with `consider`.
    fn chain(replies: usize, consider: u32, leaves: Vec<(&str, IrNodeKind)>) -> IrModel {
        let mut nodes = vec![node("root", IrNodeKind::BestScored), node("after", IrNodeKind::AfterMyMove)];
        let mut edges = vec![edge("after", "root", "scorers")];
        let mut parent = "after".to_string();
        for i in 0..replies {
            let id = format!("r{i}");
            let kind = if i % 2 == 0 {
                IrNodeKind::TheirBestReply { consider }
            } else {
                IrNodeKind::MyBestReply { consider }
            };
            nodes.push(node(&id, kind));
            edges.push(edge(&id, &parent, "evaluator"));
            parent = id;
        }
        nodes.push(node("sum", IrNodeKind::EvalSum));
        edges.push(edge("sum", &parent, "evaluator"));
        for (id, kind) in leaves {
            nodes.push(node(id, kind));
            edges.push(edge(id, "sum", "evaluators"));
        }
        model("root", nodes, edges)
    }

    /// Sieve rebuilding the old "Win or Block": take a game win, never hand the
    /// opponent one, then `tiebreak` (random when `None`).
    fn guard_sieve(tiebreak: Option<IrNodeKind>) -> IrModel {
        let mut nodes = vec![
            node("root", IrNodeKind::PriorityList),
            node("win", IrNodeKind::MoveWinsGame),
            node("safe", IrNodeKind::MoveNot),
            node("threat", IrNodeKind::MoveSendsToGameThreat),
        ];
        let mut edges = vec![
            edge("win", "root", "rule_1"),
            edge("safe", "root", "rule_2"),
            edge("threat", "safe", "check"),
        ];
        if let Some(kind) = tiebreak {
            nodes.push(node("tb", kind));
            edges.push(edge("tb", "root", "tiebreak"));
        }
        model("root", nodes, edges)
    }

    /// Plays `plies` seeded uniformly random moves from the initial position,
    /// stopping early if the game ends.
    fn random_position(seed: u64, plies: usize) -> GameState {
        let mut rng = StdRng::seed_from_u64(seed);
        let mut state = GameState::initial();
        for _ in 0..plies {
            let legal = legal_moves(&state);
            if game_result(&state).is_some() || legal.is_empty() {
                break;
            }
            state = apply_move(&state, legal[rng.gen_range(0..legal.len())]);
        }
        state
    }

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


    // ── Each node type ──

    #[test]
    fn every_selector_returns_a_legal_move() {
        let models = vec![
            single(IrNodeKind::RandomMove),
            chain(0, 0, hard_eval()),
            chain(2, 0, hard_eval()),
            chain(0, 0, vec![("mc", IrNodeKind::EvalRollouts { points: 100, playouts: 5 })]),
            guard_sieve(None),
            single(IrNodeKind::PriorityList),
            scored(vec![("c", IrNodeKind::PreferCenter { weight: 1.0 })]),
        ];
        let mut state = GameState::initial();
        state.sb[0].cells[4] = Some(Player::X);
        state.active_sb = Some(0);
        for (i, m) in models.into_iter().enumerate() {
            assert_eq!(m.validate(), Ok(()), "model {i}");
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
    fn search_chain_takes_an_immediate_win() {
        let state = winning_state();
        let mv = agent(chain(1, 0, hard_eval()), 1).next_move(&state, BUDGET).unwrap();
        assert_eq!(mv, Move { sb: 0, cell: 2 });
    }

    #[test]
    fn rollouts_chain_takes_the_only_move() {
        let mut state = GameState::initial();
        for i in 0..9 {
            if i != 2 {
                state.sb[0].cells[i] = Some(if i % 2 == 0 { Player::O } else { Player::X });
            }
        }
        state.active_sb = Some(0);
        let m = chain(0, 0, vec![("mc", IrNodeKind::EvalRollouts { points: 100, playouts: 5 })]);
        let mv = agent(m, 1).next_move(&state, BUDGET).unwrap();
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
    fn guard_sieve_takes_an_immediate_win() {
        let state = winning_state();
        for seed in 0..30 {
            let mv = agent(guard_sieve(None), seed).next_move(&state, BUDGET).unwrap();
            assert_eq!(mv, Move { sb: 0, cell: 2 });
        }
    }

    #[test]
    fn guard_sieve_never_hands_the_opponent_an_immediate_win() {
        let state = threat_state();
        let legal = legal_moves(&state);
        let unsafe_count = legal.iter().filter(|&&mv| opponent_can_win(&apply_move(&state, mv))).count();
        assert!(unsafe_count > 0 && unsafe_count < legal.len(), "fixture must contain a threat");

        let mut bare_random_blundered = false;
        for seed in 0..200 {
            let guarded = agent(guard_sieve(None), seed).next_move(&state, BUDGET).unwrap();
            assert!(!opponent_can_win(&apply_move(&state, guarded)), "seed {seed} blundered: {guarded:?}");

            let bare = agent(single(IrNodeKind::RandomMove), seed).next_move(&state, BUDGET).unwrap();
            bare_random_blundered |= opponent_can_win(&apply_move(&state, bare));
        }
        assert!(bare_random_blundered, "test is only meaningful if unguarded random blunders");
    }

    /// Spec scenario "Win or Block rebuilt": with no win, the Sieve plays
    /// among the moves that do not hand the opponent a game win, preferring
    /// centers (first in legal order on ties).
    #[test]
    fn guard_sieve_prefers_centers_among_safe_moves() {
        let mut state = threat_state();
        state.active_sb = Some(0);
        state.sb[0].cells[3] = Some(Player::X); // cell 3 would send O into its winning sub-board 3
        let m = guard_sieve(Some(IrNodeKind::PreferCenter { weight: 1.0 }));
        let mv = agent(m, 2).next_move(&state, BUDGET).unwrap();
        assert!(!opponent_can_win(&apply_move(&state, mv)));
        // Cell 4 sends O to its won sub-board 4, a free move into sub-board 3:
        // unsafe, so no center is left and the first safe move wins the tie.
        let safe: Vec<Move> =
            legal_moves(&state).into_iter().filter(|&m| !opponent_can_win(&apply_move(&state, m))).collect();
        assert!(safe.iter().all(|m| m.cell != CENTER_CELL));
        assert_eq!(mv, safe[0]);

        // Once sub-board 4 is live again, the center is safe and preferred.
        let mut state = GameState::initial();
        state.active_sb = Some(0);
        let m = guard_sieve(Some(IrNodeKind::PreferCenter { weight: 1.0 }));
        assert_eq!(agent(m, 2).next_move(&state, BUDGET).unwrap(), Move { sb: 0, cell: 4 });
    }

    #[test]
    fn sieve_with_a_search_tiebreak_composes() {
        let mut m = chain(1, 0, hard_eval());
        // Wrap the chain's scorer as the tie-break of a win-or-block Sieve.
        m.nodes.retain(|n| n.id != "root");
        m.edges.retain(|e| e.to != "root");
        let sieve = guard_sieve(None);
        m.nodes.extend(sieve.nodes);
        m.edges.extend(sieve.edges);
        m.edges.push(edge("after", "root", "tiebreak"));
        assert_eq!(m.validate(), Ok(()));
        assert_eq!(agent(m.clone(), 1).next_move(&winning_state(), BUDGET).unwrap(), Move { sb: 0, cell: 2 });
        let state = threat_state();
        let mv = agent(m, 1).next_move(&state, BUDGET).unwrap();
        assert!(!opponent_can_win(&apply_move(&state, mv)));
    }

    #[test]
    fn deepest_valid_chain_evaluates() {
        // A Sieve over 30 nested move_not blocks and a move_wins_board leaf: 32 nodes, the maximum.
        let mut nodes = vec![node("root", IrNodeKind::PriorityList)];
        let mut edges = vec![edge("n0", "root", "rule_1")];
        for i in 0..30 {
            nodes.push(node(&format!("n{i}"), IrNodeKind::MoveNot));
            let next = if i == 29 { "leaf".to_string() } else { format!("n{}", i + 1) };
            edges.push(edge(&next, &format!("n{i}"), "check"));
        }
        nodes.push(node("leaf", IrNodeKind::MoveWinsBoard));
        let m = model("root", nodes, edges);
        assert_eq!(m.validate(), Ok(()));
        assert!(with_interp(&m, &GameState::initial(), |i| i.select("root", &GameState::initial(), 0)).is_ok());
    }

    // ── Safety ──

    #[test]
    fn cyclic_unvalidated_graph_hits_the_depth_limit_and_falls_back() {
        let m = model(
            "root",
            vec![
                node("root", IrNodeKind::BestScored),
                node("after", IrNodeKind::AfterMyMove),
                node("a", IrNodeKind::EvalSum),
                node("b", IrNodeKind::EvalSum),
            ],
            vec![
                edge("after", "root", "scorers"),
                edge("a", "after", "evaluator"),
                edge("b", "a", "evaluators"),
                edge("a", "b", "evaluators"),
            ],
        );
        let state = GameState::initial();
        let result = with_interp(&m, &state, |i| i.select("root", &state, 0));
        assert!(matches!(result, Err(EvalError::DepthExceeded)));

        let mv = choose_move(&m, 1, &state, BUDGET, None).unwrap().mv;
        assert_legal(&state, mv);
    }

    #[test]
    fn malformed_graph_falls_back_to_a_legal_move() {
        let missing_input = single(IrNodeKind::IfThenElse);
        let scorer_root = single(IrNodeKind::PreferCenter { weight: 1.0 });
        let dangling = model("ghost", vec![node("a", IrNodeKind::RandomMove)], vec![]);
        let state = GameState::initial();
        for m in [missing_input, scorer_root, dangling] {
            let mv = choose_move(&m, 1, &state, BUDGET, None).unwrap().mv;
            assert_legal(&state, mv);
        }
    }

    #[test]
    fn exhausted_budget_still_returns_a_legal_move() {
        let state = GameState::initial();
        for m in [chain(4, 0, hard_eval()), chain(0, 0, vec![("mc", IrNodeKind::EvalRollouts { points: 1, playouts: 200 })])] {
            let mv = agent(m, 1).next_move(&state, Duration::ZERO).unwrap();
            assert_legal(&state, mv);
        }
    }

    #[test]
    fn heavy_nodes_respect_a_short_deadline() {
        let state = GameState::initial();
        let deadline = Duration::from_millis(150);
        for m in [chain(4, 0, hard_eval()), chain(0, 0, vec![("mc", IrNodeKind::EvalRollouts { points: 1, playouts: 200 })])] {
            let start = Instant::now();
            let mv = agent(m, 1).next_move(&state, deadline).unwrap();
            assert_legal(&state, mv);
            assert!(start.elapsed() < Duration::from_secs(1), "took {:?}", start.elapsed());
        }
    }

    #[test]
    fn caller_deadline_above_the_cap_is_clamped() {
        let start = Instant::now();
        let mut a = agent(chain(4, 0, hard_eval()), 1);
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
                guard_sieve(Some(IrNodeKind::BoardValue { weight: 2.0 })),
                chain(1, 3, hard_eval()),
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
            vec![node("a", IrNodeKind::IfThenElse), node("q", IrNodeKind::NotThis), node("p", IrNodeKind::NotThis)],
            vec![edge("q", "a", "test"), edge("p", "q", "condition"), edge("q", "p", "condition"), edge("a", "a", "then")],
        );
        assert!(CustomModelAgent::new(cyclic).is_err());
        assert!(CustomModelAgent::new(single(IrNodeKind::IfThenElse)).is_err());
        let mut not_alternating = chain(2, 0, hard_eval());
        if let Some(n) = not_alternating.nodes.iter_mut().find(|n| n.id == "r1") {
            n.kind = IrNodeKind::TheirBestReply { consider: 0 };
        }
        assert!(matches!(CustomModelAgent::new(not_alternating), Err(IrError::ReplyAlternation { .. })));
        let json_out_of_range = r#"{"version":3,"name":"m","root":"a","nodes":[{"id":"a","type":"priority_list"},{"id":"b","type":"score_if","weight":11}],"edges":[]}"#;
        assert!(matches!(CustomModelAgent::from_json(json_out_of_range), Err(CustomModelError::Invalid(_))));
        let removed = r#"{"version":1,"name":"m","root":"a","nodes":[{"id":"a","type":"minimax","depth":3}],"edges":[]}"#;
        assert!(matches!(
            CustomModelAgent::from_json(removed),
            Err(CustomModelError::Invalid(IrError::RemovedNodeKind { node, .. })) if node == "a"
        ));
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
    fn search_chain_avoids_handing_the_opponent_an_immediate_win_when_a_safe_move_exists() {
        let state = threat_state();
        let legal = legal_moves(&state);
        let unsafe_count = legal.iter().filter(|&&mv| opponent_can_win(&apply_move(&state, mv))).count();
        assert!(unsafe_count > 0 && unsafe_count < legal.len(), "fixture must contain a real threat with a safe alternative");

        for replies in [1usize, 2, 4] {
            let mv = agent(chain(replies, 0, hard_eval()), 1).next_move(&state, BUDGET).unwrap();
            assert!(!opponent_can_win(&apply_move(&state, mv)), "chain of {replies} replies blundered: {mv:?}");
        }
    }

    /// A trap: taking the tempting immediate local win in sub-board 0 (cell 2
    /// completes X's own two-in-a-row there, +100 to the depth-1 heuristic)
    /// forces the opponent into sub-board 2 (since `active_sb` becomes the
    /// played cell index), where O already has an open two-in-a-row. O
    /// completes it and, since O already owns sub-boards 5 and 8, that also
    /// completes the meta-column [2, 5, 8] — O wins the whole game.
    ///
    /// `after_my_move` over the bare evaluation (one ply) sees only the
    /// position right after its own move, so the huge local-win bonus
    /// dominates and it walks straight into the trap. Adding a
    /// `their_best_reply` explores the opponent's best reply and sees the loss.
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
    fn search_depth_matters_shallow_chain_falls_for_a_trap_deeper_chain_avoids_it() {
        let state = minimax_depth_trap_state();
        let trap = Move { sb: 0, cell: 2 };
        assert!(opponent_can_win(&apply_move(&state, trap)), "fixture's trap move must actually lose the game");

        let shallow = agent(chain(0, 0, hard_eval()), 1).next_move(&state, BUDGET).unwrap();
        assert_eq!(shallow, trap, "one ply (no adversary lookahead) is expected to walk into the trap");

        for replies in [1usize, 2, 4] {
            let deep = agent(chain(replies, 0, hard_eval()), 1).next_move(&state, BUDGET).unwrap();
            assert_ne!(deep, trap, "{replies} replies should see the opponent's forced reply and avoid the trap");
            assert!(!opponent_can_win(&apply_move(&state, deep)), "{replies} replies still picked a losing move: {deep:?}");
        }
    }

    #[test]
    fn rollouts_chain_reliably_finds_the_winning_move_among_several_options() {
        // `winning_state()`: active_sb forces play into sub-board 0, which has
        // 7 empty cells; exactly one (cell 2) wins the whole game.
        let state = winning_state();
        let winning = Move { sb: 0, cell: 2 };
        let m = chain(0, 0, vec![("mc", IrNodeKind::EvalRollouts { points: 100, playouts: 40 })]);
        const TRIALS: u64 = 20;
        let hits = (0..TRIALS)
            .filter(|&seed| agent(m.clone(), seed).next_move(&state, BUDGET).unwrap() == winning)
            .count();
        assert!(hits as f64 / TRIALS as f64 >= 0.85, "eval_rollouts only found the winning move {hits}/{TRIALS} times");
    }

    #[test]
    fn rollouts_chain_is_reproducible_for_a_fixed_seed() {
        let state = GameState::initial();
        // Only the clock can break this, so the search is far too short to reach it on a busy machine.
        let m = chain(0, 0, vec![("mc", IrNodeKind::EvalRollouts { points: 100, playouts: 5 })]);
        let first = agent(m.clone(), 7).choose(&state, MOVE_TIMEOUT).unwrap();
        let second = agent(m, 7).choose(&state, MOVE_TIMEOUT).unwrap();
        assert!(!first.timed_out && !second.timed_out, "the search ran out of time");
        assert_eq!(first.mv, second.mv);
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
        let expected = with_interp(&m, &state, |interp| {
            let mut hand_best: Option<(Move, f64)> = None;
            for mv in legal_moves(&state) {
                let total = interp.score("c", &state, mv, 0).unwrap() + interp.score("k", &state, mv, 0).unwrap();
                if hand_best.is_none_or(|(_, best)| total > best) {
                    hand_best = Some((mv, total));
                }
            }
            hand_best.unwrap().0
        });
        assert_eq!(agent(m, 1).next_move(&state, BUDGET).unwrap(), expected);
        assert_eq!(expected, Move { sb: 0, cell: 4 }, "center (weight 3) should outscore any single corner (weight 1)");
    }

    #[test]
    fn prefer_center_scores_exactly_the_center_cell_of_each_sub_board() {
        let dummy = scored(vec![("c", IrNodeKind::PreferCenter { weight: 3.0 })]);
        let state = GameState::initial();
        with_interp(&dummy, &state, |interp| {
            for sb in 0..9 {
                for cell in 0..9 {
                    let s = interp.score("c", &state, Move { sb, cell }, 0).unwrap();
                    assert_eq!(s, if cell == CENTER_CELL { 3.0 } else { 0.0 }, "sb={sb} cell={cell}");
                }
            }
        });
    }

    #[test]
    fn prefer_corner_scores_exactly_the_four_corner_cells_of_each_sub_board() {
        let dummy = scored(vec![("k", IrNodeKind::PreferCorner { weight: 2.5 })]);
        let state = GameState::initial();
        with_interp(&dummy, &state, |interp| {
            for sb in 0..9 {
                for cell in 0..9 {
                    let s = interp.score("k", &state, Move { sb, cell }, 0).unwrap();
                    assert_eq!(s, if CORNER_CELLS.contains(&cell) { 2.5 } else { 0.0 }, "sb={sb} cell={cell}");
                }
            }
        });
    }

    #[test]
    fn random_noise_score_is_bounded_and_reaches_close_to_its_weight_ceiling() {
        let dummy = scored(vec![("n", IrNodeKind::RandomNoise { weight: 4.0 })]);
        let state = GameState::initial();
        let max_seen = with_interp(&dummy, &state, |interp| {
            let mut max_seen = 0.0f64;
            for _ in 0..500 {
                let s = interp.score("n", &state, Move { sb: 0, cell: 0 }, 0).unwrap();
                assert!((0.0..4.0).contains(&s), "noise score {s} out of [0, weight)");
                max_seen = max_seen.max(s);
            }
            max_seen
        });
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
            ("mc50", chain(0, 0, vec![("mc", IrNodeKind::EvalRollouts { points: 100, playouts: 50 })])),
            ("mm1", chain(0, 0, hard_eval())),
            ("mm3", chain(2, 0, hard_eval())),
            ("guard_random", guard_sieve(None)),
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
        // semantics. `center` (best_scored[prefer_center] alone) and
        // `guard_random` are checked separately, below: this table's 10 games
        // per pairing is too small a sample to trust them on.
        assert_beats("mm3", "random", 0.7);
        assert_beats("mc50", "random", 0.6);
    }

    /// About 86% of the decisive games over 1,000 (both colors).
    #[test]
    fn guard_random_beats_random_over_a_larger_sample() {
        let (mut wins, mut losses) = (0u32, 0u32);
        for s in 0..200 {
            let (guard, random) = (guard_sieve(None), single(IrNodeKind::RandomMove));
            let guard_side = if s % 2 == 0 { Player::X } else { Player::O };
            let winner = match guard_side {
                Player::X => play_to_result(guard, random, s * 10),
                Player::O => play_to_result(random, guard, s * 10),
            };
            match winner {
                Some(p) if p == guard_side => wins += 1,
                Some(_) => losses += 1,
                None => {}
            }
        }
        let rate = f64::from(wins) / f64::from(wins + losses);
        assert!(rate >= 0.7, "guard_random won {wins} and lost {losses} ({rate:.2})");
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
        with_interp(model, state, |interp| interp.condition(node_id, state, 0).unwrap())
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
        let state = GameState::initial();
        assert!(!with_interp(&m, &state, |i| i.condition("root", &state, 0).unwrap()));
    }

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
        let state = GameState::initial();
        assert!(with_interp(&m, &state, |i| i.condition("root", &state, 0).unwrap()));
    }

    // ── Rule: if_then_else ──

    #[test]
    fn if_then_else_takes_the_then_branch_when_test_is_true() {
        let state = winning_state();
        let m = if_then_else(IrNodeKind::CanWinNow, IrNodeKind::PlayCorner, Some(IrNodeKind::RandomMove));
        assert_eq!(m.validate(), Ok(()));
        let mv = agent(m, 1).next_move(&state, BUDGET).unwrap();
        assert_eq!(mv, Move { sb: 0, cell: 2 }, "the first corner of the forced sub-board");
    }

    #[test]
    fn if_then_else_takes_the_otherwise_branch_when_test_is_false_and_connected() {
        let state = GameState::initial();
        let m = if_then_else(IrNodeKind::CanWinNow, IrNodeKind::PlayCorner, Some(IrNodeKind::PlayCenter));
        assert_eq!(m.validate(), Ok(()));
        let mv = agent(m, 1).next_move(&state, BUDGET).unwrap();
        assert_eq!(mv, Move { sb: 0, cell: 4 });
    }

    #[test]
    fn if_then_else_falls_back_to_a_random_legal_move_when_otherwise_is_unconnected() {
        let state = GameState::initial();
        let m = if_then_else(IrNodeKind::CanWinNow, IrNodeKind::PlayCorner, None);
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
    /// center; otherwise guard against a hand-me-down loss with a Sieve when
    /// threatened, else play a corner.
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
                node("guard", IrNodeKind::PriorityList),
                node("safe", IrNodeKind::MoveNot),
                node("threat", IrNodeKind::MoveSendsToGameThreat),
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
                edge("safe", "guard", "rule_1"),
                edge("threat", "safe", "check"),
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
        let result = with_interp(&m, &state, |i| i.condition("a", &state, 0));
        assert!(matches!(result, Err(EvalError::DepthExceeded)));

        let mv = choose_move(&m, 1, &state, BUDGET, None).unwrap().mv;
        assert_legal(&state, mv);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // Part D — IR v3 glass-box blocks (openspec change
    // `ai-builder-glass-box-strategy`): Evaluators, search blocks, Move
    // Checks, new Move Scorers and Questions, the Sieve, and the search
    // guarantees (pruning, deepening, parity with the built-in minimax).
    // ═══════════════════════════════════════════════════════════════════════

    /// Value of Evaluator `node_id` of `m` on `state`, from `me`'s side, with
    /// every deepening level enabled.
    fn eval_of(m: &IrModel, node_id: &str, me: Player, state: &GameState) -> f64 {
        let index = GraphIndex::new(m);
        let mut rng = StdRng::seed_from_u64(1);
        let mut interp = Interpreter {
            index: &index,
            rng: &mut rng,
            budget: u64::MAX,
            deadline_at: Instant::now() + BUDGET,
            cancel: None,
            me,
            level: usize::MAX,
            prune: true,
            root_order: HashMap::new(),
        };
        interp.evaluate(node_id, state, SearchCtx::exact(1), 0).unwrap()
    }

    fn leaf_value(kind: IrNodeKind, me: Player, state: &GameState) -> f64 {
        eval_of(&single(kind), "a", me, state)
    }

    fn check_of(kind: IrNodeKind, state: &GameState, mv: Move) -> bool {
        let m = single(kind);
        with_interp(&m, state, |i| i.check("a", state, mv, 0).unwrap())
    }

    fn score_of(m: &IrModel, node_id: &str, state: &GameState, mv: Move) -> f64 {
        with_interp(m, state, |i| i.score(node_id, state, mv, 0).unwrap())
    }

    /// Spec "Hard-equivalent evaluation": X (me) won 2 sub-boards, O won 1;
    /// across live sub-boards X has 3 open two-in-a-rows and O 1; X holds 2
    /// live centers and O 1.
    fn hard_eval_fixture() -> GameState {
        let mut state = GameState::initial();
        state.sb[0].winner = Some(SubBoardResult::X);
        state.sb[8].winner = Some(SubBoardResult::X);
        state.sb[4].winner = Some(SubBoardResult::O);
        // Sub-board 1: X two-in-a-row on 0,1 (2 empty) and X center.
        state.sb[1].cells[0] = Some(Player::X);
        state.sb[1].cells[1] = Some(Player::X);
        state.sb[1].cells[4] = Some(Player::X);
        // ... which also opens 0-4-8 and 1-4-7: 3 X two-in-a-rows in total.
        // Sub-board 2: O two-in-a-row on 3,5 around an O-free center held by X.
        state.sb[2].cells[4] = Some(Player::X);
        state.sb[2].cells[0] = Some(Player::O);
        state.sb[2].cells[6] = Some(Player::O);
        // Sub-board 3: O center.
        state.sb[3].cells[4] = Some(Player::O);
        state
    }

    #[test]
    fn hard_equivalent_evaluation_matches_the_spec_scenario() {
        let state = hard_eval_fixture();
        assert_eq!(leaf_value(IrNodeKind::EvalBoardsWon { points: 1 }, Player::X, &state), 1.0);
        assert_eq!(leaf_value(IrNodeKind::EvalTwoInRow { points: 1 }, Player::X, &state), 2.0);
        assert_eq!(leaf_value(IrNodeKind::EvalCenters { points: 1 }, Player::X, &state), 1.0);
        let m = chain(0, 0, hard_eval());
        assert_eq!(eval_of(&m, "sum", Player::X, &state), 125.0);
        // Same as the built-in Hard heuristic at depth 0.
        assert_eq!(minimax::reference_value(&state, 0, Player::X), 125);
        // From O's side every leaf flips sign.
        assert_eq!(eval_of(&m, "sum", Player::O, &state), -125.0);
    }

    #[test]
    fn finished_position_scores_exactly_the_game_over_points() {
        let won = apply_move(&winning_state(), Move { sb: 0, cell: 2 });
        assert!(game_result(&won).is_some());
        let m = chain(0, 0, hard_eval());
        assert_eq!(eval_of(&m, "sum", Player::X, &won), 10_000.0);
        assert_eq!(eval_of(&m, "sum", Player::O, &won), -10_000.0);
        for kind in [
            IrNodeKind::EvalBoardsWon { points: 100 },
            IrNodeKind::EvalMetaLines { points: 100 },
            IrNodeKind::EvalKeyBoards { points: 100 },
            IrNodeKind::EvalTempo { points: 100 },
        ] {
            assert_eq!(leaf_value(kind.clone(), Player::X, &won), 0.0, "{kind:?} must be 0 on a finished position");
        }
        assert_eq!(leaf_value(IrNodeKind::EvalRollouts { points: 7, playouts: 3 }, Player::X, &won), 7.0);
    }

    #[test]
    fn tempo_from_the_movers_side() {
        // O to move with a free move (sent to a closed sub-board) and a
        // sub-board win available: from X's side that is -(1 + 2) x 25.
        let mut state = GameState::initial();
        state.turn = Player::O;
        state.sb[6].winner = Some(SubBoardResult::X);
        state.active_sb = None;
        state.sb[2].cells[0] = Some(Player::O);
        state.sb[2].cells[1] = Some(Player::O);
        assert_eq!(leaf_value(IrNodeKind::EvalTempo { points: 25 }, Player::X, &state), -75.0);
        assert_eq!(leaf_value(IrNodeKind::EvalTempo { points: 25 }, Player::O, &state), 75.0);
    }

    #[test]
    fn meta_lines_and_key_boards_count_the_macroboard() {
        let mut state = GameState::initial();
        // X: 0 and 4 won (line 0-4-8 open), O: 2 and 5 won (line 2-5-8 open).
        state.sb[0].winner = Some(SubBoardResult::X);
        state.sb[4].winner = Some(SubBoardResult::X);
        state.sb[2].winner = Some(SubBoardResult::O);
        state.sb[5].winner = Some(SubBoardResult::O);
        // X also has 0-4 inside line... 0-4-8 is the only X line with two won and a live third.
        assert_eq!(leaf_value(IrNodeKind::EvalMetaLines { points: 1 }, Player::X, &state), 0.0);
        state.sb[1].winner = Some(SubBoardResult::X); // X: 0-1-2 blocked by O, 1-4-7 open -> 2 lines
        assert_eq!(leaf_value(IrNodeKind::EvalMetaLines { points: 1 }, Player::X, &state), 1.0);
        // Key boards: X 0(2) + 4(3) + 1(1) = 6, O 2(2) + 5(1) = 3.
        assert_eq!(leaf_value(IrNodeKind::EvalKeyBoards { points: 10 }, Player::X, &state), 30.0);
    }

    #[test]
    fn eval_sum_adds_its_inputs() {
        let state = hard_eval_fixture();
        let m = chain(
            0,
            0,
            vec![("a", IrNodeKind::EvalBoardsWon { points: 40 }), ("b", IrNodeKind::EvalCenters { points: 0 })],
        );
        assert_eq!(eval_of(&m, "sum", Player::X, &state), 40.0);
        let m = chain(
            0,
            0,
            vec![("a", IrNodeKind::EvalBoardsWon { points: 40 }), ("b", IrNodeKind::EvalBoardsWon { points: 15 })],
        );
        assert_eq!(eval_of(&m, "sum", Player::O, &state), -55.0);
    }

    #[test]
    fn eval_rollouts_is_bounded_by_its_points() {
        let state = random_position(3, 20);
        for seed in 0..5 {
            let m = single(IrNodeKind::EvalRollouts { points: 50, playouts: 10 });
            let index = GraphIndex::new(&m);
            let mut rng = StdRng::seed_from_u64(seed);
            let mut interp = Interpreter {
                index: &index,
                rng: &mut rng,
                budget: u64::MAX,
                deadline_at: Instant::now() + BUDGET,
                cancel: None,
                me: Player::X,
                level: 0,
                prune: true,
                root_order: HashMap::new(),
            };
            let v = interp.evaluate("a", &state, SearchCtx::exact(1), 0).unwrap();
            assert!((-50.0..=50.0).contains(&v), "{v}");
        }
    }

    // ── Search blocks ──

    /// Spec "Two-ply trap avoided": `after_my_move <- their_best_reply <- leaf`
    /// scores each candidate by the opponent's best (minimum) reply, and the
    /// model plays the best of those minimums — even when a candidate also
    /// has a tempting reply for us.
    #[test]
    fn two_ply_trap_avoided() {
        let state = minimax_depth_trap_state();
        let m = chain(1, 0, hard_eval());
        let leaf = chain(0, 0, hard_eval());
        let legal = legal_moves(&state);
        let hand: Vec<f64> = legal
            .iter()
            .map(|&mv| {
                let after = apply_move(&state, mv);
                if game_result(&after).is_some() {
                    return eval_of(&leaf, "sum", Player::X, &after);
                }
                legal_moves(&after)
                    .into_iter()
                    .map(|r| eval_of(&leaf, "sum", Player::X, &apply_move(&after, r)))
                    .fold(f64::INFINITY, f64::min)
            })
            .collect();
        for (i, &mv) in legal.iter().enumerate() {
            assert_eq!(score_of(&m, "after", &state, mv), hand[i], "{mv:?}");
        }
        let best = hand.iter().copied().fold(f64::NEG_INFINITY, f64::max);
        let expected = legal[hand.iter().position(|&v| v == best).unwrap()];
        assert_eq!(agent(m, 1).next_move(&state, BUDGET).unwrap(), expected);
    }

    /// Spec "Forward pruning": with `consider` 3 and a `quick_look`, only the
    /// 3 replies with the lowest `quick_look` values are searched.
    #[test]
    fn top_k_searches_only_the_best_ranked_replies() {
        let mut m = chain(1, 3, hard_eval());
        m.nodes.push(node("peek", IrNodeKind::EvalCenters { points: 1 }));
        m.edges.push(edge("peek", "r0", "quick_look"));
        assert_eq!(m.validate(), Ok(()));
        let leaf = chain(0, 0, hard_eval());
        let peek = single(IrNodeKind::EvalCenters { points: 1 });

        let mut state = GameState::initial();
        state.sb[0].cells[4] = Some(Player::X);
        state.turn = Player::O;
        state.active_sb = Some(0); // O has 8 replies
        let replies = legal_moves(&state);
        assert!(replies.len() > 3);
        let mut ranked: Vec<(Move, f64)> =
            replies.iter().map(|&r| (r, eval_of(&peek, "a", Player::X, &apply_move(&state, r)))).collect();
        ranked.sort_by(|a, b| a.1.total_cmp(&b.1));
        let expected = ranked[..3]
            .iter()
            .map(|(r, _)| eval_of(&leaf, "sum", Player::X, &apply_move(&state, *r)))
            .fold(f64::INFINITY, f64::min);
        assert_eq!(eval_of(&m, "r0", Player::X, &state), expected);

        // Without quick_look the leaf Evaluator ranks, so top-3 of the min is
        // the plain min.
        let plain = chain(1, 3, hard_eval());
        let full = legal_moves(&state)
            .into_iter()
            .map(|r| eval_of(&leaf, "sum", Player::X, &apply_move(&state, r)))
            .fold(f64::INFINITY, f64::min);
        assert_eq!(eval_of(&plain, "r0", Player::X, &state), full);
    }

    #[test]
    fn reply_block_on_a_finished_position_returns_its_input() {
        let won = apply_move(&winning_state(), Move { sb: 0, cell: 2 });
        let m = chain(2, 0, hard_eval());
        assert_eq!(eval_of(&m, "r0", Player::X, &won), 10_000.0);
    }

    #[test]
    fn deepening_truncates_reply_blocks_beyond_the_level_to_their_leaf() {
        let state = random_position(11, 30);
        let m = chain(2, 0, hard_eval());
        let index = GraphIndex::new(&m);
        assert_eq!(index.max_chain, 2);
        assert_eq!(index.leaves.get("r0"), Some(&"sum"));
        let mut rng = StdRng::seed_from_u64(1);
        let mut interp = Interpreter {
            index: &index,
            rng: &mut rng,
            budget: u64::MAX,
            deadline_at: Instant::now() + BUDGET,
            cancel: None,
            me: state.turn,
            level: 0,
            prune: true,
            root_order: HashMap::new(),
        };
        let truncated = interp.evaluate("r0", &state, SearchCtx::exact(1), 0).unwrap();
        assert_eq!(truncated, eval_of(&m, "sum", state.turn, &state));
    }

    /// Spec "Pruning does not change the choice": over >= 200 random
    /// positions, models with search blocks pick the same move with pruning
    /// (and root reordering) on and off.
    #[test]
    fn pruning_does_not_change_the_choice() {
        let mut with_quick_look = chain(2, 4, hard_eval());
        with_quick_look.nodes.push(node("peek", IrNodeKind::EvalTwoInRow { points: 1 }));
        with_quick_look.edges.push(edge("peek", "r0", "quick_look"));
        let mut two_scorers = chain(2, 0, hard_eval());
        two_scorers.nodes.push(node("c", IrNodeKind::PreferCenter { weight: 3.0 }));
        two_scorers.edges.push(edge("c", "root", "scorers"));
        let models = [chain(2, 0, hard_eval()), with_quick_look, two_scorers];

        let far = Instant::now() + Duration::from_secs(3600);
        let mut positions = 0;
        let mut seed = 0;
        while positions < 210 {
            seed += 1;
            let state = random_position(seed, 10 + (seed as usize * 7) % 50);
            if game_result(&state).is_some() || legal_moves(&state).len() > 20 {
                continue;
            }
            positions += 1;
            let m = &models[positions % models.len()];
            let pruned = run_levels(m, &mut StdRng::seed_from_u64(1), &state, u64::MAX, far, None, true);
            let plain = run_levels(m, &mut StdRng::seed_from_u64(1), &state, u64::MAX, far, None, false);
            assert_eq!(pruned.completed, pruned.levels);
            assert_eq!(pruned.chosen, plain.chosen, "seed {seed}");
        }
    }

    /// Reference suite for the parity test: late, non-finished positions
    /// reached by seeded random play, where a full-depth search is cheap.
    fn parity_positions(count: usize, max_branching: usize) -> Vec<GameState> {
        let mut out = vec![minimax_depth_trap_state(), threat_state()];
        let mut seed = 100;
        while out.len() < count {
            seed += 1;
            let state = random_position(seed, 40 + (seed as usize % 20));
            if game_result(&state).is_none() && legal_moves(&state).len() <= max_branching {
                out.push(state);
            }
        }
        out
    }

    // ── Deterministic budget ──

    /// Needs far more than `NODE_BUDGET` on an open board.
    fn over_budget_models() -> [IrModel; 2] {
        [
            chain(4, 0, hard_eval()),
            chain(2, 0, vec![("mc", IrNodeKind::EvalRollouts { points: 100, playouts: 20 })]),
        ]
    }

    /// Spec "Same move on fast and slow clocks": a small budget stands in for
    /// a fast machine, so both clocks are longer than the budget needs.
    #[test]
    fn an_exhausted_budget_cuts_at_the_same_point_whatever_the_clock() {
        for m in over_budget_models() {
            for budget in [1, 500, 5_000] {
                let state = random_position(3, 8);
                let run = |clock: Duration| {
                    run_levels(&m, &mut StdRng::seed_from_u64(1), &state, budget, Instant::now() + clock, None, true)
                };
                let (fast, slow) = (run(Duration::from_secs(2)), run(Duration::from_secs(60)));
                assert!(!fast.timed_out && !slow.timed_out);
                assert!(fast.completed < fast.levels);
                assert_eq!((fast.chosen, fast.completed, fast.used), (slow.chosen, slow.completed, slow.used));
            }
        }
    }

    #[test]
    fn rollout_moves_consume_budget() {
        let m = single(IrNodeKind::EvalRollouts { points: 1, playouts: 10 });
        let state = GameState::initial();
        let left = with_interp(&m, &state, |i| {
            i.evaluate("a", &state, SearchCtx::exact(1), 0).unwrap();
            i.budget
        });
        // No game ends in fewer than 17 moves.
        assert!(u64::MAX - left > 10 * 17, "used {}", u64::MAX - left);
    }

    #[test]
    fn the_same_seed_reproduces_the_move_and_the_position_changes_the_generator() {
        let m = single(IrNodeKind::RandomMove);
        let opening = GameState::initial();
        let a = agent(m, 7);
        assert_eq!(a.choose(&opening, BUDGET).unwrap(), a.choose(&opening, BUDGET).unwrap());
        let later = random_position(1, 20);
        assert_ne!(derive_seed(7, moves_played(&opening)), derive_seed(7, moves_played(&later)));
    }

    #[test]
    fn derived_seeds_are_stable_and_fit_a_javascript_number() {
        // Part of the contract: stored replays depend on these values.
        assert_eq!([derive_seed(0, 0), derive_seed(0, 1), derive_seed(42, 7)], [7_956_156_453_446_585, 3_886_858_653_415_212, 6_340_391_972_984_849]);
        for i in 0..1_000 {
            assert!(derive_seed(i, i) < 1 << 53);
            assert!(random_seed() < 1 << 53);
        }
    }

    #[test]
    fn only_a_move_cut_by_the_clock_is_flagged() {
        let state = GameState::initial();
        let [deep, _] = over_budget_models();
        assert!(agent(deep, 1).choose(&state, Duration::ZERO).unwrap().timed_out);
        assert!(!agent(single(IrNodeKind::RandomMove), 1).choose(&state, BUDGET).unwrap().timed_out);
    }

    /// Benchmark behind `NODE_BUDGET` (design D1):
    /// `cargo test --release node_budget_benchmark -- --ignored --nocapture`.
    #[test]
    #[ignore = "benchmark; run explicitly in release"]
    fn node_budget_benchmark() {
        let seeds: Vec<serde_json::Value> =
            serde_json::from_str(include_str!("../../tests/fixtures/tournament_seed_models.json")).unwrap();
        let mut models: Vec<(String, IrModel)> =
            seeds.iter().map(|v| parse_ir(&v.to_string()).unwrap()).map(|m| (m.name.clone(), m)).collect();
        models.extend(reference_models().into_iter().map(|(_, m)| (m.name.clone(), m)));
        models.push(("chain of 4".into(), chain(4, 0, hard_eval())));
        for (name, m) in models {
            let (mut used, mut millis, mut slowest, mut complete, mut total) = (vec![], vec![], 0.0_f64, 0, 0);
            for seed in 0..8 {
                for moves in [0, 10, 25, 40] {
                    let state = random_position(seed, moves);
                    if game_result(&state).is_some() {
                        continue;
                    }
                    let start = Instant::now();
                    let far = start + Duration::from_secs(3);
                    let run = run_levels(&m, &mut StdRng::seed_from_u64(seed), &state, u64::MAX, far, None, true);
                    let ms = start.elapsed().as_secs_f64() * 1e3;
                    total += 1;
                    complete += usize::from(run.completed == run.levels);
                    slowest = slowest.max(ms * 1e6 / run.used as f64);
                    used.push(run.used);
                    millis.push(ms);
                }
            }
            used.sort_unstable();
            millis.sort_by(f64::total_cmp);
            let mid = used.len() / 2;
            println!(
                "{name:<26} units p50 {:>9} max {:>9} | ms p50 {:>8.2} max {:>8.2} | worst ns/unit {slowest:>8.0} | complete {complete}/{total}",
                used[mid], used[used.len() - 1], millis[mid], millis[millis.len() - 1],
            );
        }
    }

    /// Asserts the chain with `replies` reply blocks over the Hard evaluation
    /// picks a move with the same `replies + 1`-ply minimax value as the
    /// built-in agent searching that depth.
    fn assert_parity(replies: usize, reference: &mut MinimaxAgent, positions: &[GameState]) {
        let m = chain(replies, 0, hard_eval());
        let far = Instant::now() + Duration::from_secs(3600);
        for (i, state) in positions.iter().enumerate() {
            let run = run_levels(&m, &mut StdRng::seed_from_u64(1), state, u64::MAX, far, None, true);
            assert_eq!(run.completed, run.levels, "position {i} did not complete");
            let ours = run.chosen.unwrap();
            let theirs = reference.next_move(state, Duration::from_secs(3600)).unwrap();
            let me = state.turn;
            let value = |mv: Move| minimax::reference_value(&apply_move(state, mv), replies as u32, me);
            assert_eq!(value(ours), value(theirs), "position {i}: {ours:?} vs built-in {theirs:?}");
        }
    }

    /// Spec "Hard reproduced from blocks" (and the depth-3 Medium analogue).
    #[test]
    fn parity_depth_3_chain_matches_medium() {
        assert_parity(2, &mut MinimaxAgent::medium(), &parity_positions(12, 20));
    }

    #[test]
    fn parity_depth_5_chain_matches_hard() {
        assert_parity(4, &mut MinimaxAgent::hard(), &parity_positions(6, 9));
    }

    /// Spec "Deep chain on the opening": a depth-5 chain on the empty board
    /// (81 legal moves) returns a legal move within the 5 s budget plus a
    /// small tolerance, from the deepest completed level.
    #[test]
    fn deep_chain_on_the_opening_respects_the_budget() {
        let state = GameState::initial();
        let start = Instant::now();
        let mv = agent(chain(4, 0, hard_eval()), 1).next_move(&state, MOVE_TIMEOUT).unwrap();
        assert_legal(&state, mv);
        assert!(start.elapsed() < MOVE_TIMEOUT + Duration::from_millis(500), "took {:?}", start.elapsed());
    }

    // ── Move Checks ──

    #[test]
    fn sending_to_a_closed_subboard_gives_a_free_move() {
        let mut state = GameState::initial();
        state.sb[2].winner = Some(SubBoardResult::O);
        state.active_sb = Some(0);
        assert!(check_of(IrNodeKind::MoveGivesFreeMove, &state, Move { sb: 0, cell: 2 }));
        assert!(!check_of(IrNodeKind::MoveGivesFreeMove, &state, Move { sb: 0, cell: 3 }));
    }

    #[test]
    fn blocking_a_local_threat() {
        let mut state = GameState::initial();
        state.sb[5].cells[0] = Some(Player::O);
        state.sb[5].cells[1] = Some(Player::O);
        state.active_sb = Some(5);
        for mv in legal_moves(&state) {
            assert_eq!(check_of(IrNodeKind::MoveBlocksBoard, &state, mv), mv.cell == 2, "{mv:?}");
        }
    }

    #[test]
    fn win_checks_and_threat_checks() {
        let state = winning_state();
        assert!(check_of(IrNodeKind::MoveWinsGame, &state, Move { sb: 0, cell: 2 }));
        assert!(check_of(IrNodeKind::MoveWinsBoard, &state, Move { sb: 0, cell: 2 }));
        assert!(!check_of(IrNodeKind::MoveWinsBoard, &state, Move { sb: 0, cell: 3 }));

        let state = threat_state();
        // Cell 3 sends O into sub-board 3, where O wins the game.
        assert!(check_of(IrNodeKind::MoveSendsToGameThreat, &state, Move { sb: 0, cell: 3 }));
        assert!(check_of(IrNodeKind::MoveSendsToBoardThreat, &state, Move { sb: 0, cell: 3 }));
        assert!(!check_of(IrNodeKind::MoveSendsToGameThreat, &state, Move { sb: 0, cell: 0 }));
        assert!(!check_of(IrNodeKind::MoveSendsToBoardThreat, &state, Move { sb: 0, cell: 0 }));
    }

    #[test]
    fn spot_checks_read_the_played_and_the_target_sub_board() {
        let state = GameState::initial();
        let mv = Move { sb: 4, cell: 2 };
        assert!(check_of(IrNodeKind::MoveBoardIs { spot: IrSpot::Center }, &state, mv));
        assert!(!check_of(IrNodeKind::MoveBoardIs { spot: IrSpot::Corner }, &state, mv));
        assert!(check_of(IrNodeKind::MoveSendsTo { spot: IrSpot::Corner }, &state, mv));
        assert!(check_of(IrNodeKind::MoveSendsTo { spot: IrSpot::Edge }, &state, Move { sb: 0, cell: 7 }));
    }

    #[test]
    fn move_logic_combinators() {
        let m = model(
            "any",
            vec![
                node("any", IrNodeKind::MoveAnyOf),
                node("all", IrNodeKind::MoveAllOf),
                node("not", IrNodeKind::MoveNot),
                node("center", IrNodeKind::MoveBoardIs { spot: IrSpot::Center }),
                node("corner", IrNodeKind::MoveSendsTo { spot: IrSpot::Corner }),
            ],
            vec![
                edge("center", "all", "checks"),
                edge("corner", "all", "checks"),
                edge("all", "not", "check"),
                edge("not", "any", "checks"),
            ],
        );
        let state = GameState::initial();
        let check = |id: &str, mv: Move| with_interp(&m, &state, |i| i.check(id, &state, mv, 0).unwrap());
        assert!(check("all", Move { sb: 4, cell: 0 }));
        assert!(!check("all", Move { sb: 4, cell: 1 }));
        assert!(!check("any", Move { sb: 4, cell: 0 }));
        assert!(check("any", Move { sb: 3, cell: 0 }));
    }

    // ── New Move Scorers and Questions ──

    #[test]
    fn conditional_points() {
        let m = model(
            "root",
            vec![
                node("root", IrNodeKind::BestScored),
                node("if", IrNodeKind::ScoreIf { weight: 5.0 }),
                node("wins", IrNodeKind::MoveWinsBoard),
            ],
            vec![edge("if", "root", "scorers"), edge("wins", "if", "check")],
        );
        let state = winning_state();
        assert_eq!(score_of(&m, "if", &state, Move { sb: 0, cell: 2 }), 5.0);
        assert_eq!(score_of(&m, "if", &state, Move { sb: 0, cell: 5 }), 0.0);
    }

    /// Spec "Zugzwang pressure": after X plays (4, 0), O is sent to sub-board
    /// 0 with 4 replies; three send X to a won board (free move) or to a board
    /// X can win, one is safe.
    #[test]
    fn zugzwang_pressure() {
        let mut state = GameState::initial();
        state.active_sb = Some(4);
        for (cell, p) in [(0, Player::X), (4, Player::O), (6, Player::O), (7, Player::X), (8, Player::X)] {
            state.sb[0].cells[cell] = Some(p);
        }
        state.sb[1].winner = Some(SubBoardResult::O); // reply cell 1: free move
        state.sb[2].cells[0] = Some(Player::X); // reply cell 2: X wins sub-board 2
        state.sb[2].cells[1] = Some(Player::X);
        state.sb[3].cells[3] = Some(Player::X); // reply cell 3: X wins sub-board 3
        state.sb[3].cells[4] = Some(Player::X);
        // Reply cell 5: sub-board 5 is empty, safe for O.
        let mv = Move { sb: 4, cell: 0 };
        assert_eq!(legal_moves(&apply_move(&state, mv)).len(), 4);
        let m = single(IrNodeKind::Squeeze { weight: 8.0 });
        assert_eq!(score_of(&m, "a", &state, mv), 6.0);

        // A move that ends the game scores 0.
        let m = single(IrNodeKind::Squeeze { weight: 8.0 });
        assert_eq!(score_of(&m, "a", &winning_state(), Move { sb: 0, cell: 2 }), 0.0);
    }

    #[test]
    fn board_value_rates_the_entered_sub_board() {
        let mut state = GameState::initial();
        state.sb[0].winner = Some(SubBoardResult::X);
        state.sb[8].winner = Some(SubBoardResult::X);
        state.sb[2].winner = Some(SubBoardResult::O);
        state.sb[6].winner = Some(SubBoardResult::O);
        let m = single(IrNodeKind::BoardValue { weight: 10.0 });
        // Center 3, +4 (0-4-8: both others mine), +2 (2-4-6: both others theirs).
        assert_eq!(score_of(&m, "a", &state, Move { sb: 4, cell: 0 }), 9.0);
        // Edge 1: 0-1-2 has a mine and a theirs, 1-4-7 is empty: 1.
        assert_eq!(score_of(&m, "a", &state, Move { sb: 1, cell: 0 }), 1.0);

        let mut state = GameState::initial();
        state.sb[0].winner = Some(SubBoardResult::X);
        // Edge 1: 0-1-2 has one mine and the third (2) live: 1 + 2 = 3, scaled by weight / 10.
        let m = single(IrNodeKind::BoardValue { weight: 5.0 });
        assert_eq!(score_of(&m, "a", &state, Move { sb: 1, cell: 0 }), 1.5);
    }

    #[test]
    fn free_move_detection() {
        let mut state = GameState::initial();
        state.sb[2].winner = Some(SubBoardResult::X);
        state.active_sb = Some(0);
        let sent_to_closed = apply_move(&state, Move { sb: 0, cell: 2 });
        assert_eq!(sent_to_closed.active_sb, None);
        assert!(condition_of(&single(IrNodeKind::IHaveFreeMove), "a", &sent_to_closed));
        assert!(!condition_of(&single(IrNodeKind::IHaveFreeMove), "a", &apply_move(&state, Move { sb: 0, cell: 3 })));
    }

    #[test]
    fn can_win_board_now_sees_a_local_win() {
        let mut state = GameState::initial();
        state.sb[3].cells[0] = Some(Player::X);
        state.sb[3].cells[4] = Some(Player::X);
        state.active_sb = Some(3);
        assert!(condition_of(&single(IrNodeKind::CanWinBoardNow), "a", &state));
        state.active_sb = Some(5);
        assert!(!condition_of(&single(IrNodeKind::CanWinBoardNow), "a", &state));
    }

    // ── Sieve ──

    #[test]
    fn sieve_skips_a_rule_nobody_passes() {
        let m = model(
            "root",
            vec![
                node("root", IrNodeKind::PriorityList),
                node("wins", IrNodeKind::MoveWinsBoard),
                node("corner", IrNodeKind::MoveSendsTo { spot: IrSpot::Corner }),
            ],
            vec![edge("wins", "root", "rule_1"), edge("corner", "root", "rule_2")],
        );
        let state = GameState::initial();
        let mut seen = std::collections::HashSet::new();
        for seed in 0..40 {
            let mv = agent(m.clone(), seed).next_move(&state, BUDGET).unwrap();
            assert!(CORNER_CELLS.contains(&mv.cell), "{mv:?}");
            seen.insert((mv.sb, mv.cell));
        }
        assert!(seen.len() > 1, "no tie-break: the survivors are chosen at random");
    }

    #[test]
    fn sieve_without_rules_or_tiebreak_plays_a_random_legal_move() {
        let state = GameState::initial();
        for seed in 0..5 {
            let mv = agent(single(IrNodeKind::PriorityList), seed).next_move(&state, BUDGET).unwrap();
            assert_legal(&state, mv);
        }
    }

    #[test]
    fn sieve_tiebreak_goes_to_the_first_legal_move_on_ties() {
        let m = model(
            "root",
            vec![node("root", IrNodeKind::PriorityList), node("k", IrNodeKind::PreferCorner { weight: 1.0 })],
            vec![edge("k", "root", "tiebreak")],
        );
        assert_eq!(agent(m, 3).next_move(&GameState::initial(), BUDGET).unwrap(), Move { sb: 0, cell: 0 });
    }

    // ── Reference models (`/docs/reference-models/`) ──

    fn reference_models() -> Vec<(String, IrModel)> {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../docs/reference-models");
        let mut out: Vec<(String, IrModel)> = std::fs::read_dir(&dir)
            .unwrap()
            .map(|e| e.unwrap().path())
            .filter(|p| p.extension().and_then(|x| x.to_str()) == Some("json"))
            .map(|p| (p.display().to_string(), parse_ir(&std::fs::read_to_string(&p).unwrap()).unwrap()))
            .collect();
        out.sort_by(|a, b| a.0.cmp(&b.0));
        out
    }

    #[test]
    fn reference_models_validate_and_play_legal_moves() {
        let models = reference_models();
        assert_eq!(models.len(), 6);
        let state = random_position(5, 12);
        for (name, m) in models {
            let mv = agent(m, 1).next_move(&state, Duration::from_millis(300)).unwrap();
            assert!(legal_moves(&state).contains(&mv), "{name}");
        }
    }

    /// Spec task 8.3: each reference model against the built-in Hard, once
    /// with each color, same per-move budget for both. Slow; run with
    /// `cargo test --release reference_models_vs_hard -- --ignored --nocapture`.
    #[test]
    #[ignore = "plays full games against the built-in Hard; run explicitly"]
    fn reference_models_vs_hard() {
        let budget = Duration::from_millis(
            std::env::var("REF_BUDGET_MS").ok().and_then(|v| v.parse().ok()).unwrap_or(1000),
        );
        for (name, m) in reference_models() {
            let mut record = Vec::new();
            for model_is_x in [true, false] {
                let mut ours = agent(m.clone(), 7);
                let mut hard = MinimaxAgent::hard();
                let mut state = GameState::initial();
                while game_result(&state).is_none() {
                    let ours_to_move = (state.turn == Player::X) == model_is_x;
                    let mv = if ours_to_move {
                        ours.next_move(&state, budget).unwrap()
                    } else {
                        hard.next_move(&state, budget).unwrap()
                    };
                    state = apply_move(&state, mv);
                }
                let ours_player = if model_is_x { Player::X } else { Player::O };
                record.push(match game_result(&state).and_then(sub_board_owner) {
                    Some(p) if p == ours_player => "W",
                    Some(_) => "L",
                    None => "D",
                });
            }
            let short = name.rsplit('/').next().unwrap_or(&name);
            println!("{short:<32} as X: {}  as O: {}", record[0], record[1]);
        }
    }
}
