//! JSON Intermediate Representation (IR) for custom AI models built in the
//! visual AI Builder (openspec changes `ai-engineer-mvp`, design Decision 2;
//! `ai-visual-builder`: IR v2 adds sensors, boolean logic, if/then/else and
//! explicit play actions; `ai-builder-glass-box-strategy`: IR v3 adds
//! Evaluators, hand-wired search blocks, Move Checks and the Sieve, and removes
//! the black-box deciders `minimax`, `flat_monte_carlo` and `win_or_block`).
//!
//! Mirrors `packages/types/src/ir.ts` — keep both in sync.
//!
//! The IR is a small DAG: `nodes` (one output port each, zero or more typed
//! input ports) wired by `edges`, plus a `root` node that must output a
//! `Selector`. It carries no layout data and uses only ordered `Vec`s and
//! plain structs, so a model always serializes to the same JSON.
//!
//! Versioning: v1, v2 and v3 models are accepted on read (existing saved
//! models are hashed and must keep validating) — see `SUPPORTED_IR_VERSIONS`
//! and `IrModel::validate`. The compiler must emit the lowest version that
//! fits the graph, so the canonical JSON of pre-existing models stays
//! byte-identical. A model containing a node kind newer than its version is
//! invalid (`IrError::UnsupportedNodeKind`). The removed black-box kinds are
//! not variants of `IrNodeKind`, so JSON containing them fails to deserialize
//! in every version.
//!
//! This module only defines and validates the data. The interpreter and
//! `CustomModelAgent` live in `custom_model.rs`.

use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};
use thiserror::Error;

// ─── Limits ───────────────────────────────────────────────────────────────────

/// Latest schema version. The compiler emits the *lowest* version a graph
/// fits, so a model may legitimately carry an older one — see below.
pub const IR_VERSION: u32 = 3;
/// IR versions accepted on read. Validate membership here, not equality with `IR_VERSION`.
pub const SUPPORTED_IR_VERSIONS: [u32; 3] = [1, 2, IR_VERSION];
pub const MAX_NODES: usize = 32;
pub const MAX_ID_LEN: usize = 64;
/// Max edges into one multi-input port (e.g. `best_scored.scorers`).
pub const MAX_MULTI_INPUTS: usize = 8;
pub const MIN_PLAYOUTS: u32 = 1;
pub const MAX_PLAYOUTS: u32 = 200;
pub const MIN_WEIGHT: f64 = 0.0;
pub const MAX_WEIGHT: f64 = 10.0;
/// Inclusive. A flat-board cell index (0-8), e.g. `CellIsEmpty.cell`.
pub const MIN_CELL: u32 = 0;
pub const MAX_CELL: u32 = 8;
/// Inclusive. The right-hand side of a `CountCheck` comparison.
pub const MIN_SENSOR_VALUE: u32 = 0;
pub const MAX_SENSOR_VALUE: u32 = 81;
/// Inclusive. Every Evaluator leaf's `points`.
pub const MIN_POINTS: u32 = 0;
pub const MAX_POINTS: u32 = 10_000;
/// Inclusive. Top-K of a reply block; 0 means every reply.
pub const MIN_CONSIDER: u32 = 0;
pub const MAX_CONSIDER: u32 = 81;
/// Black-box node kinds removed from every IR version (see module docs).
pub const REMOVED_NODE_KINDS: [&str; 3] = ["minimax", "flat_monte_carlo", "win_or_block"];
/// Rule ports of `PriorityList`, in evaluation order.
pub const SIEVE_RULE_PORTS: [&str; 6] = ["rule_1", "rule_2", "rule_3", "rule_4", "rule_5", "rule_6"];

// ─── Model ────────────────────────────────────────────────────────────────────

/// Injected at save time from the active Supabase session.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SignedBy {
    pub user_id: String,
    pub display_name: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct IrModel {
    pub version: u32,
    pub name: String,
    /// `None` until the model is saved (test-play IR is unsigned).
    #[serde(default)]
    pub signed_by: Option<SignedBy>,
    /// Id of the node whose output is the model's move selector.
    pub root: String,
    pub nodes: Vec<IrNode>,
    pub edges: Vec<IrEdge>,
}

/// Connects the output of node `from` to input port `to_port` of node `to`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct IrEdge {
    pub from: String,
    pub to: String,
    pub to_port: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct IrNode {
    pub id: String,
    /// Flattened so the JSON is `{ "id": .., "type": "prefer_center", "weight": 3 }`.
    #[serde(flatten)]
    pub kind: IrNodeKind,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum IrNodeKind {
    // Selectors (output: Selector)
    /// Uniformly random legal move.
    RandomMove,
    /// Play the legal move with the highest weighted sum of the `scorers` inputs.
    BestScored,
    // Scorers (output: Scorer); `weight` within MIN_WEIGHT..=MAX_WEIGHT
    PreferCenter { weight: f64 },
    PreferCorner { weight: f64 },
    /// Random jitter added to a move's score; adds variety between models.
    RandomNoise { weight: f64 },

    // Sensors (v2; output: Condition, no inputs)
    /// True iff some legal move has `mv.cell == cell` (MIN_CELL..=MAX_CELL).
    CellIsEmpty { cell: u32 },
    /// True iff `counter(state) <comparison> value` (MIN_SENSOR_VALUE..=MAX_SENSOR_VALUE).
    /// See `IrCounter` for counter semantics.
    CountCheck { counter: IrCounter, comparison: IrComparison, value: u32 },
    /// True iff some legal move wins the whole game for the side to move.
    CanWinNow,
    /// True iff, after some legal move of ours, the opponent would have a
    /// move that wins the whole game.
    OpponentCanWinNow,

    // Logic (v2; output: Condition)
    /// AND over all `conditions` inputs.
    AllOf,
    /// OR over all `conditions` inputs.
    AnyOf,
    /// Negation of the `condition` input.
    NotThis,

    // Rule (v2; output: Selector)
    /// Evaluates `test`; on true follows `then`; on false follows
    /// `otherwise` when connected, otherwise falls back to a uniformly
    /// random legal move.
    IfThenElse,

    // Actions (v2; output: Selector, no inputs)
    /// A legal move with `cell == 4`; if none, a random legal move.
    PlayCenter,
    /// A legal move with `cell` in {0,2,6,8}; if none, a random legal move.
    PlayCorner,
    /// A legal move with `mv.cell == cell` (MIN_CELL..=MAX_CELL); if none, a random legal move.
    PlayCell { cell: u32 },

    // ── IR v3: glass-box blocks. `me` is the player to move at the root
    // decision; see `custom_model.rs` for the exact semantics. ──

    // Evaluator leaves (output: Evaluator, no inputs); `points` within MIN_POINTS..=MAX_POINTS.
    EvalGameOver { points: u32 },
    EvalBoardsWon { points: u32 },
    EvalTwoInRow { points: u32 },
    EvalCenters { points: u32 },
    EvalMetaLines { points: u32 },
    EvalKeyBoards { points: u32 },
    EvalTempo { points: u32 },
    /// `playouts` within MIN_PLAYOUTS..=MAX_PLAYOUTS.
    EvalRollouts { points: u32, playouts: u32 },
    /// Sum of the `evaluators` inputs.
    EvalSum,

    // Search (no strategy of their own)
    /// Move Scorer: the `evaluator` input's value after the candidate move.
    AfterMyMove,
    /// Evaluator: min over the opponent's replies; `consider` within MIN_CONSIDER..=MAX_CONSIDER.
    TheirBestReply { consider: u32 },
    /// Evaluator: max over my replies; `consider` within MIN_CONSIDER..=MAX_CONSIDER.
    MyBestReply { consider: u32 },

    // Move Checks (output: MoveCheck)
    MoveWinsGame,
    MoveWinsBoard,
    MoveBlocksBoard,
    MoveGivesFreeMove,
    MoveSendsToBoardThreat,
    MoveSendsToGameThreat,
    MoveBoardIs { spot: IrSpot },
    MoveSendsTo { spot: IrSpot },
    MoveAllOf,
    MoveAnyOf,
    MoveNot,

    // Move Scorers (output: Scorer); `weight` within MIN_WEIGHT..=MAX_WEIGHT
    ScoreIf { weight: f64 },
    Squeeze { weight: f64 },
    BoardValue { weight: f64 },

    // Questions (output: Condition, no inputs)
    IHaveFreeMove,
    CanWinBoardNow,

    // Decider
    /// Sieve: ordered `rule_1..rule_6` Move Checks, then `tiebreak` Move Scorers.
    PriorityList,
}

/// Where a sub-board sits on the macroboard.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum IrSpot {
    /// Index 4.
    Center,
    /// Indices 0, 2, 6, 8.
    Corner,
    /// Indices 1, 3, 5, 7.
    Edge,
}

impl IrSpot {
    pub fn of(index: usize) -> Self {
        match index {
            4 => Self::Center,
            0 | 2 | 6 | 8 => Self::Corner,
            _ => Self::Edge,
        }
    }
}

/// What a `CountCheck` counts. `me = state.turn`, `opp = me.opponent()`.
///
/// - `MovesPlayed` — total non-empty cells across all 9 sub-boards.
/// - `MySubBoards` / `OpponentSubBoards` — sub-boards whose `winner` is `me`
///   / `opp` (a draw counts for neither).
/// - `MyMarksInBoard` / `OpponentMarksInBoard` / `EmptyCellsInBoard` —
///   counted over the active sub-board when `state.active_sb` is `Some(i)`;
///   over all 81 cells when it is `None` (free choice).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum IrCounter {
    MyMarksInBoard,
    OpponentMarksInBoard,
    EmptyCellsInBoard,
    MovesPlayed,
    MySubBoards,
    OpponentSubBoards,
}

/// Integer comparison of a counter's value against `CountCheck.value`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum IrComparison {
    Eq,
    Neq,
    Gt,
    Gte,
    Lt,
    Lte,
}

// ─── Ports ────────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PortType {
    /// Picks a move for the current game state.
    Selector,
    /// Rates a candidate move; only consumable by `BestScored`.
    Scorer,
    /// Yields true/false about the position.
    Condition,
    /// Scores a board position from the model's side.
    Evaluator,
    /// Yields true/false about one candidate move.
    MoveCheck,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PortSpec {
    pub name: &'static str,
    pub ty: PortType,
    /// true: up to MAX_MULTI_INPUTS edges; false: at most one.
    pub multi: bool,
    /// The port accepts zero edges (0..=1 single, 0..=MAX_MULTI_INPUTS multi).
    pub optional: bool,
}

const fn port(name: &'static str, ty: PortType, multi: bool, optional: bool) -> PortSpec {
    PortSpec { name, ty, multi, optional }
}

const NO_PORTS: &[PortSpec] = &[];
const SCORER_PORTS: &[PortSpec] = &[PortSpec {
    name: "scorers",
    ty: PortType::Scorer,
    multi: true,
    optional: false,
}];
const CONDITIONS_PORTS: &[PortSpec] = &[PortSpec {
    name: "conditions",
    ty: PortType::Condition,
    multi: true,
    optional: false,
}];
const CONDITION_PORTS: &[PortSpec] = &[PortSpec {
    name: "condition",
    ty: PortType::Condition,
    multi: false,
    optional: false,
}];
const IF_THEN_ELSE_PORTS: &[PortSpec] = &[
    PortSpec { name: "test", ty: PortType::Condition, multi: false, optional: false },
    PortSpec { name: "then", ty: PortType::Selector, multi: false, optional: false },
    PortSpec { name: "otherwise", ty: PortType::Selector, multi: false, optional: true },
];
const EVALUATORS_PORTS: &[PortSpec] = &[port("evaluators", PortType::Evaluator, true, false)];
const EVALUATOR_PORTS: &[PortSpec] = &[port("evaluator", PortType::Evaluator, false, false)];
const REPLY_PORTS: &[PortSpec] = &[
    port("evaluator", PortType::Evaluator, false, false),
    port("quick_look", PortType::Evaluator, false, true),
];
const CHECKS_PORTS: &[PortSpec] = &[port("checks", PortType::MoveCheck, true, false)];
const CHECK_PORTS: &[PortSpec] = &[port("check", PortType::MoveCheck, false, false)];
const SIEVE_PORTS: &[PortSpec] = &[
    port(SIEVE_RULE_PORTS[0], PortType::MoveCheck, false, true),
    port(SIEVE_RULE_PORTS[1], PortType::MoveCheck, false, true),
    port(SIEVE_RULE_PORTS[2], PortType::MoveCheck, false, true),
    port(SIEVE_RULE_PORTS[3], PortType::MoveCheck, false, true),
    port(SIEVE_RULE_PORTS[4], PortType::MoveCheck, false, true),
    port(SIEVE_RULE_PORTS[5], PortType::MoveCheck, false, true),
    port("tiebreak", PortType::Scorer, true, true),
];

impl IrNodeKind {
    pub fn output_type(&self) -> PortType {
        match self {
            Self::RandomMove
            | Self::BestScored
            | Self::IfThenElse
            | Self::PlayCenter
            | Self::PlayCorner
            | Self::PlayCell { .. }
            | Self::PriorityList => PortType::Selector,
            Self::PreferCenter { .. }
            | Self::PreferCorner { .. }
            | Self::RandomNoise { .. }
            | Self::AfterMyMove
            | Self::ScoreIf { .. }
            | Self::Squeeze { .. }
            | Self::BoardValue { .. } => PortType::Scorer,
            Self::CellIsEmpty { .. }
            | Self::CountCheck { .. }
            | Self::CanWinNow
            | Self::OpponentCanWinNow
            | Self::AllOf
            | Self::AnyOf
            | Self::NotThis
            | Self::IHaveFreeMove
            | Self::CanWinBoardNow => PortType::Condition,
            Self::EvalGameOver { .. }
            | Self::EvalBoardsWon { .. }
            | Self::EvalTwoInRow { .. }
            | Self::EvalCenters { .. }
            | Self::EvalMetaLines { .. }
            | Self::EvalKeyBoards { .. }
            | Self::EvalTempo { .. }
            | Self::EvalRollouts { .. }
            | Self::EvalSum
            | Self::TheirBestReply { .. }
            | Self::MyBestReply { .. } => PortType::Evaluator,
            Self::MoveWinsGame
            | Self::MoveWinsBoard
            | Self::MoveBlocksBoard
            | Self::MoveGivesFreeMove
            | Self::MoveSendsToBoardThreat
            | Self::MoveSendsToGameThreat
            | Self::MoveBoardIs { .. }
            | Self::MoveSendsTo { .. }
            | Self::MoveAllOf
            | Self::MoveAnyOf
            | Self::MoveNot => PortType::MoveCheck,
        }
    }

    pub fn input_ports(&self) -> &'static [PortSpec] {
        match self {
            Self::BestScored => SCORER_PORTS,
            Self::AllOf | Self::AnyOf => CONDITIONS_PORTS,
            Self::NotThis => CONDITION_PORTS,
            Self::IfThenElse => IF_THEN_ELSE_PORTS,
            Self::EvalSum => EVALUATORS_PORTS,
            Self::AfterMyMove => EVALUATOR_PORTS,
            Self::TheirBestReply { .. } | Self::MyBestReply { .. } => REPLY_PORTS,
            Self::MoveAllOf | Self::MoveAnyOf => CHECKS_PORTS,
            Self::MoveNot | Self::ScoreIf { .. } => CHECK_PORTS,
            Self::PriorityList => SIEVE_PORTS,
            Self::RandomMove
            | Self::PreferCenter { .. }
            | Self::PreferCorner { .. }
            | Self::RandomNoise { .. }
            | Self::CellIsEmpty { .. }
            | Self::CountCheck { .. }
            | Self::CanWinNow
            | Self::OpponentCanWinNow
            | Self::PlayCenter
            | Self::PlayCorner
            | Self::PlayCell { .. }
            | Self::EvalGameOver { .. }
            | Self::EvalBoardsWon { .. }
            | Self::EvalTwoInRow { .. }
            | Self::EvalCenters { .. }
            | Self::EvalMetaLines { .. }
            | Self::EvalKeyBoards { .. }
            | Self::EvalTempo { .. }
            | Self::EvalRollouts { .. }
            | Self::MoveWinsGame
            | Self::MoveWinsBoard
            | Self::MoveBlocksBoard
            | Self::MoveGivesFreeMove
            | Self::MoveSendsToBoardThreat
            | Self::MoveSendsToGameThreat
            | Self::MoveBoardIs { .. }
            | Self::MoveSendsTo { .. }
            | Self::Squeeze { .. }
            | Self::BoardValue { .. }
            | Self::IHaveFreeMove
            | Self::CanWinBoardNow => NO_PORTS,
        }
    }

    /// True for `TheirBestReply` / `MyBestReply`.
    pub fn is_reply(&self) -> bool {
        matches!(self, Self::TheirBestReply { .. } | Self::MyBestReply { .. })
    }

    fn params_in_range(&self) -> bool {
        let weight_ok = |w: &f64| (MIN_WEIGHT..=MAX_WEIGHT).contains(w);
        let cell_ok = |c: &u32| (MIN_CELL..=MAX_CELL).contains(c);
        let sensor_value_ok = |v: &u32| (MIN_SENSOR_VALUE..=MAX_SENSOR_VALUE).contains(v);
        let points_ok = |p: &u32| (MIN_POINTS..=MAX_POINTS).contains(p);
        let consider_ok = |k: &u32| (MIN_CONSIDER..=MAX_CONSIDER).contains(k);
        match self {
            Self::PreferCenter { weight }
            | Self::PreferCorner { weight }
            | Self::RandomNoise { weight }
            | Self::ScoreIf { weight }
            | Self::Squeeze { weight }
            | Self::BoardValue { weight } => weight_ok(weight),
            Self::CellIsEmpty { cell } | Self::PlayCell { cell } => cell_ok(cell),
            Self::CountCheck { value, .. } => sensor_value_ok(value),
            Self::EvalGameOver { points }
            | Self::EvalBoardsWon { points }
            | Self::EvalTwoInRow { points }
            | Self::EvalCenters { points }
            | Self::EvalMetaLines { points }
            | Self::EvalKeyBoards { points }
            | Self::EvalTempo { points } => points_ok(points),
            Self::EvalRollouts { points, playouts } => {
                points_ok(points) && (MIN_PLAYOUTS..=MAX_PLAYOUTS).contains(playouts)
            }
            Self::TheirBestReply { consider } | Self::MyBestReply { consider } => consider_ok(consider),
            Self::RandomMove
            | Self::BestScored
            | Self::CanWinNow
            | Self::OpponentCanWinNow
            | Self::AllOf
            | Self::AnyOf
            | Self::NotThis
            | Self::IfThenElse
            | Self::PlayCenter
            | Self::PlayCorner
            | Self::EvalSum
            | Self::AfterMyMove
            | Self::MoveWinsGame
            | Self::MoveWinsBoard
            | Self::MoveBlocksBoard
            | Self::MoveGivesFreeMove
            | Self::MoveSendsToBoardThreat
            | Self::MoveSendsToGameThreat
            | Self::MoveBoardIs { .. }
            | Self::MoveSendsTo { .. }
            | Self::MoveAllOf
            | Self::MoveAnyOf
            | Self::MoveNot
            | Self::IHaveFreeMove
            | Self::CanWinBoardNow
            | Self::PriorityList => true,
        }
    }

    /// Lowest `IR_VERSION` that supports this node kind. Mirrors TS `irNodeMinVersion()`.
    pub fn min_version(&self) -> u32 {
        match self {
            Self::RandomMove
            | Self::BestScored
            | Self::PreferCenter { .. }
            | Self::PreferCorner { .. }
            | Self::RandomNoise { .. } => 1,
            Self::CellIsEmpty { .. }
            | Self::CountCheck { .. }
            | Self::CanWinNow
            | Self::OpponentCanWinNow
            | Self::AllOf
            | Self::AnyOf
            | Self::NotThis
            | Self::IfThenElse
            | Self::PlayCenter
            | Self::PlayCorner
            | Self::PlayCell { .. } => 2,
            _ => 3,
        }
    }
}

// ─── Validation ───────────────────────────────────────────────────────────────

#[derive(Debug, Error, PartialEq, Eq)]
pub enum IrError {
    #[error("unsupported IR version {0} (expected one of {SUPPORTED_IR_VERSIONS:?})")]
    UnsupportedVersion(u32),
    #[error("node {node}: this node kind is not supported in IR version {version}")]
    UnsupportedNodeKind { node: String, version: u32 },
    #[error("model must have between 1 and {MAX_NODES} nodes")]
    NodeCount,
    #[error("invalid node id: {0:?}")]
    InvalidId(String),
    #[error("duplicate node id: {0}")]
    DuplicateNodeId(String),
    #[error("node {0}: parameter out of range")]
    ParamOutOfRange(String),
    #[error("edge references unknown node: {0}")]
    UnknownNode(String),
    #[error("node {node} has no input port {port}")]
    UnknownPort { node: String, port: String },
    #[error("duplicate edge {from} -> {to}.{port}")]
    DuplicateEdge { from: String, to: String, port: String },
    #[error("edge {from} -> {to}.{port}: port type mismatch")]
    TypeMismatch { from: String, to: String, port: String },
    #[error("node {node} port {port}: wrong number of connections")]
    PortConnections { node: String, port: String },
    #[error("root node {0} is missing or does not output a selector")]
    InvalidRoot(String),
    #[error("model graph contains a cycle")]
    Cycle,
    /// The JSON uses a black-box kind that no IR version supports anymore.
    #[error("node {node}: the {kind} block was removed (black box); rebuild it from glass-box blocks")]
    RemovedNodeKind { node: String, kind: String },
    /// A reply block is reached with the wrong side to move (or with both).
    #[error("node {node}: search blocks must alternate — {reason}")]
    ReplyAlternation { node: String, reason: &'static str },
}

/// The first node of raw IR JSON whose `type` is a removed black-box kind.
/// Run before deserializing so the error names the node instead of failing
/// with a generic unknown-variant message.
pub fn find_removed_node_kind(ir: &serde_json::Value) -> Option<IrError> {
    ir.get("nodes")?.as_array()?.iter().find_map(|node| {
        let kind = node.get("type")?.as_str()?;
        REMOVED_NODE_KINDS.contains(&kind).then(|| IrError::RemovedNodeKind {
            node: node.get("id").and_then(|id| id.as_str()).unwrap_or_default().to_string(),
            kind: kind.to_string(),
        })
    })
}

// ─── Migration ────────────────────────────────────────────────────────────────

/// Why a model cannot be migrated to `IR_VERSION`. Such a model is kept, listed
/// with this reason and exportable, but not playable. Mirrors TS `RetiredReason`.
#[derive(Debug, Error, PartialEq, Eq)]
pub enum Retired {
    #[error("uses removed block {0}")]
    RemovedBlock(String),
    #[error("uses unsupported IR version {0}")]
    UnsupportedVersion(serde_json::Value),
}

/// v2 only added node kinds (sensors, logic, play actions).
fn migrate_v1_to_v2(ir: &mut serde_json::Value) {
    ir["version"] = 2.into();
}

/// v3 only added node kinds; the kinds it removed retire the model before this runs.
fn migrate_v2_to_v3(ir: &mut serde_json::Value) {
    ir["version"] = 3.into();
}

/// `MIGRATIONS[i]` upgrades version `i + 1` to `i + 2`. The length is tied to
/// `IR_VERSION`, so bumping it does not compile without a new migration.
const MIGRATIONS: [fn(&mut serde_json::Value); IR_VERSION as usize - 1] = [migrate_v1_to_v2, migrate_v2_to_v3];

/// Upgrades raw IR JSON to `IR_VERSION`, one version at a time. Does not
/// validate the model otherwise. Stored bytes are never rewritten (a model's
/// identity is their hash): this runs every time a model is loaded.
pub fn migrate(mut ir: serde_json::Value) -> Result<serde_json::Value, Retired> {
    if let Some(IrError::RemovedNodeKind { kind, .. }) = find_removed_node_kind(&ir) {
        return Err(Retired::RemovedBlock(kind));
    }
    let version = ir["version"].as_u64().filter(|v| (1..=u64::from(IR_VERSION)).contains(v));
    let Some(version) = version else {
        return Err(Retired::UnsupportedVersion(ir["version"].clone()));
    };
    for step in &MIGRATIONS[version as usize - 1..] {
        step(&mut ir);
    }
    Ok(ir)
}

impl IrModel {
    /// Checks version, size limits, parameter bounds, port typing and
    /// arity, root type, and acyclicity. Does not check `signed_by`.
    pub fn validate(&self) -> Result<(), IrError> {
        if !SUPPORTED_IR_VERSIONS.contains(&self.version) {
            return Err(IrError::UnsupportedVersion(self.version));
        }
        if self.nodes.is_empty() || self.nodes.len() > MAX_NODES {
            return Err(IrError::NodeCount);
        }

        let mut by_id: HashMap<&str, &IrNode> = HashMap::new();
        for node in &self.nodes {
            if node.id.is_empty() || node.id.len() > MAX_ID_LEN {
                return Err(IrError::InvalidId(node.id.clone()));
            }
            if node.kind.min_version() > self.version {
                return Err(IrError::UnsupportedNodeKind {
                    node: node.id.clone(),
                    version: self.version,
                });
            }
            if !node.kind.params_in_range() {
                return Err(IrError::ParamOutOfRange(node.id.clone()));
            }
            if by_id.insert(node.id.as_str(), node).is_some() {
                return Err(IrError::DuplicateNodeId(node.id.clone()));
            }
        }

        let mut seen_edges: HashSet<(&str, &str, &str)> = HashSet::new();
        let mut incoming: HashMap<(&str, &str), usize> = HashMap::new();
        for edge in &self.edges {
            let from = by_id
                .get(edge.from.as_str())
                .ok_or_else(|| IrError::UnknownNode(edge.from.clone()))?;
            let to = by_id
                .get(edge.to.as_str())
                .ok_or_else(|| IrError::UnknownNode(edge.to.clone()))?;
            let port = to
                .kind
                .input_ports()
                .iter()
                .find(|p| p.name == edge.to_port)
                .ok_or_else(|| IrError::UnknownPort {
                    node: edge.to.clone(),
                    port: edge.to_port.clone(),
                })?;
            if !seen_edges.insert((&edge.from, &edge.to, &edge.to_port)) {
                return Err(IrError::DuplicateEdge {
                    from: edge.from.clone(),
                    to: edge.to.clone(),
                    port: edge.to_port.clone(),
                });
            }
            if from.kind.output_type() != port.ty {
                return Err(IrError::TypeMismatch {
                    from: edge.from.clone(),
                    to: edge.to.clone(),
                    port: edge.to_port.clone(),
                });
            }
            *incoming.entry((to.id.as_str(), port.name)).or_insert(0) += 1;
        }

        for node in &self.nodes {
            for port in node.kind.input_ports() {
                let count = incoming.get(&(node.id.as_str(), port.name)).copied().unwrap_or(0);
                let min = if port.optional { 0 } else { 1 };
                let max = if port.multi { MAX_MULTI_INPUTS } else { 1 };
                if count < min || count > max {
                    return Err(IrError::PortConnections {
                        node: node.id.clone(),
                        port: port.name.to_string(),
                    });
                }
            }
        }

        match by_id.get(self.root.as_str()) {
            Some(root) if root.kind.output_type() == PortType::Selector => {}
            _ => return Err(IrError::InvalidRoot(self.root.clone())),
        }

        self.check_acyclic()?;
        self.check_reply_alternation()
    }

    /// Parity propagation (design D4): from each `AfterMyMove`, labels every
    /// Evaluator node with the side to move on the positions it evaluates.
    /// `AfterMyMove.evaluator` sees the opponent to move; a reply block's
    /// `evaluator` / `quick_look` inputs see the other side; `EvalSum` passes
    /// its own side through. `TheirBestReply` must only see the opponent to
    /// move and `MyBestReply` only `me`. Assumes an acyclic, well-typed graph.
    fn check_reply_alternation(&self) -> Result<(), IrError> {
        let kinds: HashMap<&str, &IrNodeKind> =
            self.nodes.iter().map(|n| (n.id.as_str(), &n.kind)).collect();
        let inputs_of = |id: &str, port: &str| -> Vec<&str> {
            self.edges
                .iter()
                .filter(|e| e.to == id && e.to_port == port)
                .map(|e| e.from.as_str())
                .collect()
        };

        // `true` = `me` to move, `false` = opponent to move.
        let mut seen: HashSet<(&str, bool)> = HashSet::new();
        let mut stack: Vec<(&str, bool)> = Vec::new();
        for node in &self.nodes {
            if matches!(node.kind, IrNodeKind::AfterMyMove) {
                stack.extend(inputs_of(&node.id, "evaluator").into_iter().map(|id| (id, false)));
            }
        }

        while let Some((id, me_to_move)) = stack.pop() {
            if !seen.insert((id, me_to_move)) {
                continue;
            }
            let Some(kind) = kinds.get(id) else { continue };
            match kind {
                IrNodeKind::TheirBestReply { .. } | IrNodeKind::MyBestReply { .. } => {
                    let wants_me = matches!(kind, IrNodeKind::MyBestReply { .. });
                    if wants_me != me_to_move {
                        let reason = if wants_me {
                            "after my move it is the opponent who moves; use their_best_reply here"
                        } else {
                            "after the opponent's reply it is me who moves; use my_best_reply here"
                        };
                        return Err(IrError::ReplyAlternation { node: id.to_string(), reason });
                    }
                    for port in ["evaluator", "quick_look"] {
                        stack.extend(inputs_of(id, port).into_iter().map(|c| (c, !me_to_move)));
                    }
                }
                IrNodeKind::EvalSum => {
                    stack.extend(inputs_of(id, "evaluators").into_iter().map(|c| (c, me_to_move)));
                }
                _ => {}
            }
        }
        Ok(())
    }

    /// Kahn's algorithm: the graph is acyclic iff every node can be removed
    /// in dependency order. Assumes edges were already checked to reference
    /// existing nodes.
    fn check_acyclic(&self) -> Result<(), IrError> {
        let mut pending: HashMap<&str, usize> =
            self.nodes.iter().map(|n| (n.id.as_str(), 0)).collect();
        for edge in &self.edges {
            if let Some(count) = pending.get_mut(edge.to.as_str()) {
                *count += 1;
            }
        }

        let mut ready: Vec<&str> = pending
            .iter()
            .filter(|(_, &count)| count == 0)
            .map(|(&id, _)| id)
            .collect();
        let mut removed = 0;
        while let Some(id) = ready.pop() {
            removed += 1;
            for edge in self.edges.iter().filter(|e| e.from == id) {
                if let Some(count) = pending.get_mut(edge.to.as_str()) {
                    *count -= 1;
                    if *count == 0 {
                        ready.push(edge.to.as_str());
                    }
                }
            }
        }

        if removed == self.nodes.len() {
            Ok(())
        } else {
            Err(IrError::Cycle)
        }
    }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    fn node(id: &str, kind: IrNodeKind) -> IrNode {
        IrNode { id: id.into(), kind }
    }

    fn edge(from: &str, to: &str, port: &str) -> IrEdge {
        IrEdge { from: from.into(), to: to.into(), to_port: port.into() }
    }

    /// if_then_else(test = can_win_now, then = play_center, otherwise = play_corner). All v2.
    fn if_then_else_model() -> IrModel {
        IrModel {
            version: 2,
            name: "V2 Sample".into(),
            signed_by: None,
            root: "rule".into(),
            nodes: vec![
                node("rule", IrNodeKind::IfThenElse),
                node("q", IrNodeKind::CanWinNow),
                node("then_move", IrNodeKind::PlayCenter),
                node("else_move", IrNodeKind::PlayCorner),
            ],
            edges: vec![
                edge("q", "rule", "test"),
                edge("then_move", "rule", "then"),
                edge("else_move", "rule", "otherwise"),
            ],
        }
    }

    /// if_then_else(test = can_win_now, then = play_center, otherwise = best_scored(prefer_center, prefer_corner)).
    fn sample_model() -> IrModel {
        IrModel {
            version: IR_VERSION,
            name: "Sample".into(),
            signed_by: Some(SignedBy { user_id: "u-1".into(), display_name: "Ada".into() }),
            root: "root".into(),
            nodes: vec![
                node("root", IrNodeKind::IfThenElse),
                node("pick", IrNodeKind::BestScored),
                node("center", IrNodeKind::PreferCenter { weight: 2.5 }),
                node("corner", IrNodeKind::PreferCorner { weight: 1.0 }),
                node("q", IrNodeKind::CanWinNow),
                node("play", IrNodeKind::PlayCenter),
            ],
            edges: vec![
                edge("pick", "root", "otherwise"),
                edge("center", "pick", "scorers"),
                edge("corner", "pick", "scorers"),
                edge("q", "root", "test"),
                edge("play", "root", "then"),
            ],
        }
    }

    /// best_scored <- after_my_move <- replies... <- eval_sum(game_over, boards_won),
    /// `replies` given as `true` for my_best_reply, `false` for their_best_reply,
    /// outermost first.
    fn chain_model(replies: &[bool]) -> IrModel {
        let mut nodes = vec![
            node("root", IrNodeKind::BestScored),
            node("after", IrNodeKind::AfterMyMove),
            node("sum", IrNodeKind::EvalSum),
            node("over", IrNodeKind::EvalGameOver { points: 10_000 }),
            node("won", IrNodeKind::EvalBoardsWon { points: 100 }),
        ];
        let mut edges = vec![
            edge("after", "root", "scorers"),
            edge("over", "sum", "evaluators"),
            edge("won", "sum", "evaluators"),
        ];
        let mut parent = ("after".to_string(), "evaluator");
        for (i, &mine) in replies.iter().enumerate() {
            let id = format!("r{i}");
            let kind = if mine {
                IrNodeKind::MyBestReply { consider: 0 }
            } else {
                IrNodeKind::TheirBestReply { consider: 0 }
            };
            nodes.push(node(&id, kind));
            edges.push(edge(&id, &parent.0, parent.1));
            parent = (id, "evaluator");
        }
        edges.push(edge("sum", &parent.0, parent.1));
        IrModel { version: IR_VERSION, name: "Chain".into(), signed_by: None, root: "root".into(), nodes, edges }
    }

    #[test]
    fn serde_roundtrip_preserves_model() {
        let model = sample_model();
        let json = serde_json::to_string(&model).unwrap();
        let back: IrModel = serde_json::from_str(&json).unwrap();
        assert_eq!(model, back);
        // Deterministic: re-serializing yields identical JSON.
        assert_eq!(json, serde_json::to_string(&back).unwrap());
    }

    #[test]
    fn json_shape_is_flat_with_type_tag() {
        let json = serde_json::to_value(sample_model()).unwrap();
        assert_eq!(json["signed_by"]["user_id"], "u-1");
        assert_eq!(json["nodes"][0]["type"], "if_then_else");
        assert_eq!(json["nodes"][2]["type"], "prefer_center");
        assert_eq!(json["nodes"][2]["weight"], 2.5);
        assert_eq!(json["edges"][0]["to_port"], "otherwise");
    }

    #[test]
    fn every_node_kind_roundtrips() {
        let kinds = vec![
            IrNodeKind::RandomMove,
            IrNodeKind::BestScored,
            IrNodeKind::PreferCenter { weight: 1.0 },
            IrNodeKind::PreferCorner { weight: 0.5 },
            IrNodeKind::RandomNoise { weight: 3.0 },
            IrNodeKind::CellIsEmpty { cell: 4 },
            IrNodeKind::CountCheck {
                counter: IrCounter::EmptyCellsInBoard,
                comparison: IrComparison::Gte,
                value: 1,
            },
            IrNodeKind::CanWinNow,
            IrNodeKind::OpponentCanWinNow,
            IrNodeKind::AllOf,
            IrNodeKind::AnyOf,
            IrNodeKind::NotThis,
            IrNodeKind::IfThenElse,
            IrNodeKind::PlayCenter,
            IrNodeKind::PlayCorner,
            IrNodeKind::PlayCell { cell: 4 },
            IrNodeKind::EvalGameOver { points: 10_000 },
            IrNodeKind::EvalBoardsWon { points: 100 },
            IrNodeKind::EvalTwoInRow { points: 10 },
            IrNodeKind::EvalCenters { points: 5 },
            IrNodeKind::EvalMetaLines { points: 50 },
            IrNodeKind::EvalKeyBoards { points: 20 },
            IrNodeKind::EvalTempo { points: 25 },
            IrNodeKind::EvalRollouts { points: 100, playouts: 20 },
            IrNodeKind::EvalSum,
            IrNodeKind::AfterMyMove,
            IrNodeKind::TheirBestReply { consider: 3 },
            IrNodeKind::MyBestReply { consider: 0 },
            IrNodeKind::MoveWinsGame,
            IrNodeKind::MoveWinsBoard,
            IrNodeKind::MoveBlocksBoard,
            IrNodeKind::MoveGivesFreeMove,
            IrNodeKind::MoveSendsToBoardThreat,
            IrNodeKind::MoveSendsToGameThreat,
            IrNodeKind::MoveBoardIs { spot: IrSpot::Center },
            IrNodeKind::MoveSendsTo { spot: IrSpot::Edge },
            IrNodeKind::MoveAllOf,
            IrNodeKind::MoveAnyOf,
            IrNodeKind::MoveNot,
            IrNodeKind::ScoreIf { weight: 5.0 },
            IrNodeKind::Squeeze { weight: 8.0 },
            IrNodeKind::BoardValue { weight: 2.0 },
            IrNodeKind::IHaveFreeMove,
            IrNodeKind::CanWinBoardNow,
            IrNodeKind::PriorityList,
        ];
        for kind in kinds {
            let n = node("n", kind);
            let back: IrNode = serde_json::from_str(&serde_json::to_string(&n).unwrap()).unwrap();
            assert_eq!(n, back);
        }
    }

    #[test]
    fn v2_node_json_shape_is_flat_with_type_tag() {
        let json = serde_json::to_value(node("n", IrNodeKind::CellIsEmpty { cell: 4 })).unwrap();
        assert_eq!(json["type"], "cell_is_empty");
        assert_eq!(json["cell"], 4);

        let json = serde_json::to_value(node(
            "n",
            IrNodeKind::CountCheck {
                counter: IrCounter::EmptyCellsInBoard,
                comparison: IrComparison::Gte,
                value: 1,
            },
        ))
        .unwrap();
        assert_eq!(json["type"], "count_check");
        assert_eq!(json["counter"], "empty_cells_in_board");
        assert_eq!(json["comparison"], "gte");
        assert_eq!(json["value"], 1);
    }

    #[test]
    fn missing_signed_by_deserializes_as_none() {
        let json = r#"{"version":1,"name":"m","root":"a","nodes":[{"id":"a","type":"random_move"}],"edges":[]}"#;
        let model: IrModel = serde_json::from_str(json).unwrap();
        assert_eq!(model.signed_by, None);
        assert_eq!(model.validate(), Ok(()));
    }

    #[test]
    fn valid_model_passes_validation() {
        assert_eq!(sample_model().validate(), Ok(()));
    }

    #[test]
    fn rejects_out_of_range_params() {
        let mut m = sample_model();
        m.nodes.push(node("big", IrNodeKind::EvalBoardsWon { points: MAX_POINTS * 2 }));
        assert_eq!(m.validate(), Err(IrError::ParamOutOfRange("big".into())));

        let mut m = sample_model();
        m.nodes.push(node("wide", IrNodeKind::TheirBestReply { consider: MAX_CONSIDER + 1 }));
        assert_eq!(m.validate(), Err(IrError::ParamOutOfRange("wide".into())));

        let mut m = sample_model();
        m.nodes.push(node("mc", IrNodeKind::EvalRollouts { points: 100, playouts: 0 }));
        assert_eq!(m.validate(), Err(IrError::ParamOutOfRange("mc".into())));

        let mut m = sample_model();
        m.nodes[2] = node("center", IrNodeKind::PreferCenter { weight: f64::NAN });
        assert_eq!(m.validate(), Err(IrError::ParamOutOfRange("center".into())));
    }

    #[test]
    fn rejects_type_mismatch() {
        let mut m = sample_model();
        // A selector wired into a scorer port.
        m.nodes.push(node("rnd", IrNodeKind::RandomMove));
        m.edges.push(edge("rnd", "pick", "scorers"));
        assert!(matches!(m.validate(), Err(IrError::TypeMismatch { .. })));
    }

    #[test]
    fn rejects_missing_required_input() {
        let mut m = sample_model();
        m.edges.retain(|e| e.to_port != "test"); // root loses its question
        assert!(matches!(m.validate(), Err(IrError::PortConnections { .. })));
    }

    #[test]
    fn rejects_non_selector_root() {
        let mut m = sample_model();
        m.root = "center".into();
        assert_eq!(m.validate(), Err(IrError::InvalidRoot("center".into())));
    }

    #[test]
    fn rejects_cycles() {
        let m = IrModel {
            version: IR_VERSION,
            name: "loop".into(),
            signed_by: None,
            root: "root".into(),
            nodes: vec![
                node("root", IrNodeKind::IfThenElse),
                node("then", IrNodeKind::RandomMove),
                node("a", IrNodeKind::NotThis),
                node("b", IrNodeKind::NotThis),
            ],
            edges: vec![
                edge("a", "root", "test"),
                edge("then", "root", "then"),
                edge("b", "a", "condition"),
                edge("a", "b", "condition"),
            ],
        };
        assert_eq!(m.validate(), Err(IrError::Cycle));
    }

    #[test]
    fn rejects_bad_version_duplicates_and_unknown_refs() {
        let mut m = sample_model();
        m.version = 99;
        assert_eq!(m.validate(), Err(IrError::UnsupportedVersion(99)));

        let mut m = sample_model();
        m.nodes.push(node("root", IrNodeKind::RandomMove));
        assert_eq!(m.validate(), Err(IrError::DuplicateNodeId("root".into())));

        let mut m = sample_model();
        m.edges.push(edge("ghost", "pick", "scorers"));
        assert_eq!(m.validate(), Err(IrError::UnknownNode("ghost".into())));

        let mut m = sample_model();
        m.edges.push(edge("center", "pick", "nope"));
        assert!(matches!(m.validate(), Err(IrError::UnknownPort { .. })));
    }

    #[test]
    fn v1_model_still_validates() {
        let json = r#"{"version":1,"name":"m","root":"a","nodes":[{"id":"a","type":"best_scored"},{"id":"c","type":"prefer_center","weight":1.0}],"edges":[{"from":"c","to":"a","to_port":"scorers"}]}"#;
        let model: IrModel = serde_json::from_str(json).unwrap();
        assert_eq!(model.validate(), Ok(()));
    }

    #[test]
    fn v2_model_with_only_v2_kinds_validates() {
        let mut m = sample_model();
        m.version = 2;
        assert_eq!(m.validate(), Ok(()));
    }

    #[test]
    fn removed_black_box_kinds_fail_to_parse_in_every_version() {
        for version in SUPPORTED_IR_VERSIONS {
            for kind in [r#""type":"minimax","depth":3"#, r#""type":"flat_monte_carlo","playouts":50"#, r#""type":"win_or_block""#] {
                let json = format!(
                    r#"{{"version":{version},"name":"m","root":"a","nodes":[{{"id":"a",{kind}}}],"edges":[]}}"#
                );
                assert!(serde_json::from_str::<IrModel>(&json).is_err(), "v{version} accepted {kind}");
            }
        }
    }

    #[test]
    fn v3_node_kind_in_v2_model_is_rejected() {
        let mut m = chain_model(&[false]);
        m.version = 2;
        assert!(matches!(m.validate(), Err(IrError::UnsupportedNodeKind { version: 2, .. })));
    }

    #[test]
    fn evaluator_into_move_check_port_is_a_type_mismatch() {
        let mut m = chain_model(&[]);
        m.nodes.push(node("not", IrNodeKind::MoveNot));
        m.edges.push(edge("won", "not", "check"));
        assert!(matches!(m.validate(), Err(IrError::TypeMismatch { .. })));
    }

    #[test]
    fn sieve_with_no_inputs_is_valid_and_tiebreak_accepts_up_to_eight() {
        let mut m = IrModel {
            version: IR_VERSION,
            name: "Sieve".into(),
            signed_by: None,
            root: "s".into(),
            nodes: vec![node("s", IrNodeKind::PriorityList)],
            edges: vec![],
        };
        assert_eq!(m.validate(), Ok(()));
        for i in 0..MAX_MULTI_INPUTS + 1 {
            m.nodes.push(node(&format!("c{i}"), IrNodeKind::PreferCenter { weight: 1.0 }));
            m.edges.push(edge(&format!("c{i}"), "s", "tiebreak"));
        }
        assert!(matches!(m.validate(), Err(IrError::PortConnections { .. })));
        m.edges.pop();
        assert_eq!(m.validate(), Ok(()));
    }

    // ── Reply alternation ──

    #[test]
    fn alternating_chain_is_valid() {
        assert_eq!(chain_model(&[false, true]).validate(), Ok(()));
        assert_eq!(chain_model(&[false, true, false, true]).validate(), Ok(()));
    }

    #[test]
    fn two_opponent_replies_in_a_row_are_rejected_naming_the_second() {
        assert!(matches!(
            chain_model(&[false, false]).validate(),
            Err(IrError::ReplyAlternation { node, .. }) if node == "r1"
        ));
    }

    #[test]
    fn my_reply_directly_after_my_move_is_rejected() {
        assert!(matches!(
            chain_model(&[true]).validate(),
            Err(IrError::ReplyAlternation { node, .. }) if node == "r0"
        ));
    }

    #[test]
    fn reply_block_reachable_at_both_parities_is_rejected() {
        // after <- their(r0) <- sum2(my(r1) <- sum, their(r2) <- sum), and a
        // second after_my_move feeds r2 directly: r2 is reached with the
        // opponent to move via `after2` and with me to move via `sum2`.
        let mut m = chain_model(&[false, true]);
        m.nodes.push(node("sum2", IrNodeKind::EvalSum));
        m.nodes.push(node("r2", IrNodeKind::TheirBestReply { consider: 0 }));
        m.nodes.push(node("after2", IrNodeKind::AfterMyMove));
        m.edges.retain(|e| !(e.from == "r1" && e.to == "r0"));
        m.edges.push(edge("sum2", "r0", "evaluator"));
        m.edges.push(edge("r1", "sum2", "evaluators"));
        m.edges.push(edge("r2", "sum2", "evaluators"));
        m.edges.push(edge("sum", "r2", "evaluator"));
        m.edges.push(edge("after2", "root", "scorers"));
        m.edges.push(edge("r2", "after2", "evaluator"));
        assert!(matches!(m.validate(), Err(IrError::ReplyAlternation { node, .. }) if node == "r2"));
    }

    #[test]
    fn quick_look_flips_the_side_too() {
        let mut m = chain_model(&[false]);
        m.nodes.push(node("peek", IrNodeKind::TheirBestReply { consider: 0 }));
        m.nodes.push(node("leaf", IrNodeKind::EvalCenters { points: 5 }));
        m.edges.push(edge("peek", "r0", "quick_look"));
        m.edges.push(edge("leaf", "peek", "evaluator"));
        assert!(matches!(m.validate(), Err(IrError::ReplyAlternation { node, .. }) if node == "peek"));
    }

    #[test]
    fn accepts_optional_port_with_zero_or_one_edge_rejects_two() {
        // Zero edges into `otherwise`: falls back to random at runtime, valid at validation time.
        let mut m = if_then_else_model();
        m.edges.retain(|e| e.to_port != "otherwise");
        assert_eq!(m.validate(), Ok(()));

        // One edge into `otherwise`: valid (the base fixture already has this).
        assert_eq!(if_then_else_model().validate(), Ok(()));

        // Two edges into `otherwise`: exceeds the non-multi max of 1.
        let mut m = if_then_else_model();
        m.nodes.push(node("second_else", IrNodeKind::PlayCenter));
        m.edges.push(edge("second_else", "rule", "otherwise"));
        assert!(matches!(m.validate(), Err(IrError::PortConnections { .. })));
    }

    #[test]
    fn rejects_condition_into_selector_port_type_mismatch() {
        let mut m = if_then_else_model();
        // `q` (a Condition) wired into `then`, which expects a Selector.
        m.edges.push(edge("q", "rule", "then"));
        assert!(matches!(m.validate(), Err(IrError::TypeMismatch { .. })));
    }

    #[test]
    fn rejects_v2_node_kind_in_v1_model() {
        let mut m = if_then_else_model();
        m.version = 1;
        assert_eq!(
            m.validate(),
            Err(IrError::UnsupportedNodeKind { node: "rule".into(), version: 1 })
        );
    }

    // ── Shared vectors (`/test-vectors/ir/`, also run by the TypeScript suite) ──

    /// The `BuilderIssueCode` a vector names for each error.
    fn issue_code(err: &IrError) -> (&'static str, Option<&str>) {
        match err {
            IrError::UnsupportedVersion(_) => ("unsupported_version", None),
            IrError::UnsupportedNodeKind { node, .. } => ("unsupported_node_kind", Some(node)),
            IrError::NodeCount => ("node_count", None),
            IrError::InvalidId(id) => ("invalid_id", Some(id)),
            IrError::DuplicateNodeId(id) => ("duplicate_node_id", Some(id)),
            IrError::ParamOutOfRange(id) => ("param_out_of_range", Some(id)),
            IrError::UnknownNode(id) => ("unknown_node", Some(id)),
            IrError::UnknownPort { node, .. } => ("unknown_port", Some(node)),
            IrError::DuplicateEdge { to, .. } => ("duplicate_edge", Some(to)),
            IrError::TypeMismatch { to, .. } => ("type_mismatch", Some(to)),
            IrError::PortConnections { node, .. } => ("port_connections", Some(node)),
            IrError::InvalidRoot(id) => ("invalid_root", Some(id)),
            IrError::Cycle => ("cycle", None),
            IrError::ReplyAlternation { node, .. } => ("reply_alternation", Some(node)),
            IrError::RemovedNodeKind { node, .. } => ("unknown_node", Some(node)),
        }
    }

    #[test]
    fn shared_ir_vectors() {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../test-vectors/ir");
        let mut ran = 0;
        for entry in std::fs::read_dir(&dir).unwrap() {
            let path = entry.unwrap().path();
            if path.extension().and_then(|e| e.to_str()) != Some("json") {
                continue;
            }
            let name = path.display().to_string();
            let vector: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
            let expect = &vector["expect"];
            let to_outcome = |e: IrError| {
                let (code, node) = issue_code(&e);
                (code.to_string(), node.map(str::to_string))
            };
            let outcome = match find_removed_node_kind(&vector["ir"]) {
                Some(err) => Err(to_outcome(err)),
                None => {
                    let model: IrModel = serde_json::from_value(vector["ir"].clone()).unwrap();
                    model.validate().map_err(to_outcome)
                }
            };
            if expect["valid"] == true {
                assert_eq!(outcome, Ok(()), "{name}");
            } else {
                let (code, node) = outcome.expect_err(&name);
                assert_eq!(code, expect["code"].as_str().unwrap(), "{name}");
                if let Some(want) = expect["node"].as_str() {
                    assert_eq!(node.as_deref(), Some(want), "{name}");
                }
            }
            ran += 1;
        }
        assert!(ran >= 10, "expected the shared vectors in {}, ran {ran}", dir.display());
    }

    fn vectors_in(dir: &str) -> Vec<(String, serde_json::Value)> {
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../test-vectors").join(dir);
        std::fs::read_dir(&dir)
            .unwrap()
            .map(|entry| entry.unwrap().path())
            .filter(|path| path.extension().is_some_and(|e| e == "json"))
            .map(|path| {
                let vector = serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
                (path.display().to_string(), vector)
            })
            .collect()
    }

    #[test]
    fn shared_migration_vectors() {
        let vectors = vectors_in("ir/migrations");
        assert!(vectors.len() >= 5, "ran {}", vectors.len());
        for (name, vector) in vectors {
            match migrate(vector["ir"].clone()) {
                Ok(migrated) => {
                    assert_eq!(migrated, vector["expect"]["migrated"], "{name}");
                    for ir in [&vector["ir"], &migrated] {
                        let model: IrModel = serde_json::from_value(ir.clone()).unwrap();
                        assert_eq!(model.validate(), Ok(()), "{name}");
                    }
                }
                Err(retired) => assert_eq!(retired.to_string(), vector["expect"]["retired"], "{name}"),
            }
        }
    }

    #[test]
    fn every_valid_ir_vector_migrates_from_every_version_that_supports_it() {
        let mut migrated = 0;
        for (name, vector) in vectors_in("ir").into_iter().filter(|(_, v)| v["expect"]["valid"] == true) {
            let model: IrModel = serde_json::from_value(vector["ir"].clone()).unwrap();
            let lowest = model.nodes.iter().map(|n| n.kind.min_version()).max().unwrap();
            for version in lowest..=IR_VERSION {
                let mut old = vector["ir"].clone();
                old["version"] = version.into();
                let mut current = vector["ir"].clone();
                current["version"] = IR_VERSION.into();
                assert_eq!(migrate(old), Ok(current), "{name} from v{version}");
                migrated += 1;
            }
        }
        assert!(migrated > 0);
    }
}
