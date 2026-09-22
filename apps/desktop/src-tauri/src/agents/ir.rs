//! JSON Intermediate Representation (IR) for custom AI models built in the
//! visual AI Builder (openspec changes `ai-engineer-mvp`, design Decision 2,
//! and `ai-visual-builder`: IR v2 adds sensors, boolean logic, if/then/else
//! and explicit play actions).
//!
//! Mirrors `packages/types/src/ir.ts` — keep both in sync.
//!
//! The IR is a small DAG: `nodes` (one output port each, zero or more typed
//! input ports) wired by `edges`, plus a `root` node that must output a
//! `Selector`. It carries no layout data and uses only ordered `Vec`s and
//! plain structs, so a model always serializes to the same JSON.
//!
//! Versioning: both v1 and v2 models are accepted on read (existing saved
//! models are hashed and must keep validating) — see `SUPPORTED_IR_VERSIONS`
//! and `IrModel::validate`. The compiler must emit the lowest version that
//! fits the graph, so the canonical JSON of pre-existing v1 models stays
//! byte-identical. A v1 model containing a v2 node kind is invalid
//! (`IrError::UnsupportedNodeKind`).
//!
//! This module only defines and validates the data. The interpreter and
//! `CustomModelAgent` live in `custom_model.rs`.

use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};
use thiserror::Error;

// ─── Limits ───────────────────────────────────────────────────────────────────

/// Latest schema version. The compiler emits the *lowest* version a graph
/// fits, so a model may legitimately carry an older one — see below.
pub const IR_VERSION: u32 = 2;
/// IR versions accepted on read. Validate membership here, not equality with `IR_VERSION`.
pub const SUPPORTED_IR_VERSIONS: [u32; 2] = [1, IR_VERSION];
pub const MAX_NODES: usize = 32;
pub const MAX_ID_LEN: usize = 64;
/// Max edges into one multi-input port (e.g. `best_scored.scorers`).
pub const MAX_MULTI_INPUTS: usize = 8;
pub const MIN_DEPTH: u32 = 1;
pub const MAX_DEPTH: u32 = 5;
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
    /// Flattened so the JSON is `{ "id": .., "type": "minimax", "depth": 3 }`.
    #[serde(flatten)]
    pub kind: IrNodeKind,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum IrNodeKind {
    // Selectors (output: Selector)
    /// Uniformly random legal move.
    RandomMove,
    /// Alpha-beta minimax, `depth` plies (MIN_DEPTH..=MAX_DEPTH).
    Minimax { depth: u32 },
    /// Flat Monte Carlo, `playouts` rollouts per candidate move (MIN_PLAYOUTS..=MAX_PLAYOUTS).
    FlatMonteCarlo { playouts: u32 },
    /// Take an immediate win, else block the opponent's, else defer to input `fallback`.
    WinOrBlock,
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
    /// Yields true/false.
    Condition,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PortSpec {
    pub name: &'static str,
    pub ty: PortType,
    /// true: 1..=MAX_MULTI_INPUTS edges; false: exactly one (unless optional).
    pub multi: bool,
    /// Only meaningful when `multi` is false: the port accepts 0 or 1 edge
    /// instead of exactly 1. Not used together with `multi: true`.
    pub optional: bool,
}

const NO_PORTS: &[PortSpec] = &[];
const FALLBACK_PORTS: &[PortSpec] = &[PortSpec {
    name: "fallback",
    ty: PortType::Selector,
    multi: false,
    optional: false,
}];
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

impl IrNodeKind {
    pub fn output_type(&self) -> PortType {
        match self {
            Self::RandomMove
            | Self::Minimax { .. }
            | Self::FlatMonteCarlo { .. }
            | Self::WinOrBlock
            | Self::BestScored
            | Self::IfThenElse
            | Self::PlayCenter
            | Self::PlayCorner
            | Self::PlayCell { .. } => PortType::Selector,
            Self::PreferCenter { .. } | Self::PreferCorner { .. } | Self::RandomNoise { .. } => {
                PortType::Scorer
            }
            Self::CellIsEmpty { .. }
            | Self::CountCheck { .. }
            | Self::CanWinNow
            | Self::OpponentCanWinNow
            | Self::AllOf
            | Self::AnyOf
            | Self::NotThis => PortType::Condition,
        }
    }

    pub fn input_ports(&self) -> &'static [PortSpec] {
        match self {
            Self::WinOrBlock => FALLBACK_PORTS,
            Self::BestScored => SCORER_PORTS,
            Self::AllOf | Self::AnyOf => CONDITIONS_PORTS,
            Self::NotThis => CONDITION_PORTS,
            Self::IfThenElse => IF_THEN_ELSE_PORTS,
            Self::RandomMove
            | Self::Minimax { .. }
            | Self::FlatMonteCarlo { .. }
            | Self::PreferCenter { .. }
            | Self::PreferCorner { .. }
            | Self::RandomNoise { .. }
            | Self::CellIsEmpty { .. }
            | Self::CountCheck { .. }
            | Self::CanWinNow
            | Self::OpponentCanWinNow
            | Self::PlayCenter
            | Self::PlayCorner
            | Self::PlayCell { .. } => NO_PORTS,
        }
    }

    fn params_in_range(&self) -> bool {
        let weight_ok = |w: &f64| (MIN_WEIGHT..=MAX_WEIGHT).contains(w);
        let cell_ok = |c: &u32| (MIN_CELL..=MAX_CELL).contains(c);
        let sensor_value_ok = |v: &u32| (MIN_SENSOR_VALUE..=MAX_SENSOR_VALUE).contains(v);
        match self {
            Self::Minimax { depth } => (MIN_DEPTH..=MAX_DEPTH).contains(depth),
            Self::FlatMonteCarlo { playouts } => (MIN_PLAYOUTS..=MAX_PLAYOUTS).contains(playouts),
            Self::PreferCenter { weight }
            | Self::PreferCorner { weight }
            | Self::RandomNoise { weight } => weight_ok(weight),
            Self::CellIsEmpty { cell } | Self::PlayCell { cell } => cell_ok(cell),
            Self::CountCheck { value, .. } => sensor_value_ok(value),
            Self::RandomMove
            | Self::WinOrBlock
            | Self::BestScored
            | Self::CanWinNow
            | Self::OpponentCanWinNow
            | Self::AllOf
            | Self::AnyOf
            | Self::NotThis
            | Self::IfThenElse
            | Self::PlayCenter
            | Self::PlayCorner => true,
        }
    }

    /// Lowest `IR_VERSION` that supports this node kind. Mirrors TS `irNodeMinVersion()`.
    pub fn min_version(&self) -> u32 {
        match self {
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
            Self::RandomMove
            | Self::Minimax { .. }
            | Self::FlatMonteCarlo { .. }
            | Self::WinOrBlock
            | Self::BestScored
            | Self::PreferCenter { .. }
            | Self::PreferCorner { .. }
            | Self::RandomNoise { .. } => 1,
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

        self.check_acyclic()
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

    /// win_or_block(fallback = best_scored(prefer_center, prefer_corner)).
    fn sample_model() -> IrModel {
        IrModel {
            version: IR_VERSION,
            name: "Sample".into(),
            signed_by: Some(SignedBy { user_id: "u-1".into(), display_name: "Ada".into() }),
            root: "root".into(),
            nodes: vec![
                node("root", IrNodeKind::WinOrBlock),
                node("pick", IrNodeKind::BestScored),
                node("center", IrNodeKind::PreferCenter { weight: 2.5 }),
                node("corner", IrNodeKind::PreferCorner { weight: 1.0 }),
            ],
            edges: vec![
                edge("pick", "root", "fallback"),
                edge("center", "pick", "scorers"),
                edge("corner", "pick", "scorers"),
            ],
        }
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
        assert_eq!(json["nodes"][0]["type"], "win_or_block");
        assert_eq!(json["nodes"][2]["type"], "prefer_center");
        assert_eq!(json["nodes"][2]["weight"], 2.5);
        assert_eq!(json["edges"][0]["to_port"], "fallback");
    }

    #[test]
    fn every_node_kind_roundtrips() {
        let kinds = vec![
            IrNodeKind::RandomMove,
            IrNodeKind::Minimax { depth: 3 },
            IrNodeKind::FlatMonteCarlo { playouts: 50 },
            IrNodeKind::WinOrBlock,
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
        m.nodes.push(node("deep", IrNodeKind::Minimax { depth: MAX_DEPTH + 1 }));
        assert_eq!(m.validate(), Err(IrError::ParamOutOfRange("deep".into())));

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
        m.edges.remove(0); // root loses its fallback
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
            root: "a".into(),
            nodes: vec![node("a", IrNodeKind::WinOrBlock), node("b", IrNodeKind::WinOrBlock)],
            edges: vec![edge("b", "a", "fallback"), edge("a", "b", "fallback")],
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
        let mut m = sample_model();
        m.version = 1;
        assert_eq!(m.validate(), Ok(()));
    }

    #[test]
    fn v2_model_with_only_v1_kinds_validates() {
        assert_eq!(sample_model().validate(), Ok(()));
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
}
