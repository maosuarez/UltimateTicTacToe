//! Tests that drive the desktop app through Tauri's real IPC command
//! dispatch (`tauri::test::mock_builder` + `tauri::test::get_ipc_response`),
//! not by calling Rust functions directly. This exercises the exact code
//! path the frontend uses — command routing, camelCase argument
//! deserialization, response/event serialization — using a `WebviewWindow`
//! backed by `tauri::test::MockRuntime` instead of a real OS window.
//!
//! `tauri`'s `test` feature is a `[dev-dependencies]` entry (see
//! `Cargo.toml`), so this whole module (declared `#[cfg(test)] mod
//! ipc_tests;` in `lib.rs`) only exists inside `cargo test` and never touches
//! a production build.
//!
//! `contract` cross-checks these commands' wire shapes against the shared
//! JSON fixtures in `/test-vectors/ipc/`, which a Vitest suite
//! (`apps/desktop/src/services/native/__tests__/ipcContract.test.ts`) checks
//! from the TypeScript side against the same types the frontend imports.

mod contract;
mod csp;

use std::sync::Mutex;
use std::time::{Duration, Instant};

use rusqlite::Connection;
use serde::de::DeserializeOwned;
use serde_json::{json, Value};
use tauri::ipc::{CallbackFn, InvokeResponseBody};
use tauri::test::{mock_builder, MockRuntime, INVOKE_KEY};
use tauri::webview::InvokeRequest;
use tauri::{App, Listener, Manager, WebviewWindow, WebviewWindowBuilder};

use crate::agents::contract::AgentMeta;
use crate::agents::ir::{IrEdge, IrModel, IrNode, IrNodeKind, SignedBy, IR_VERSION};
use crate::agents::registry::AgentRegistry;
use crate::db;
use crate::game::rules::{apply_move, legal_moves};
use crate::game::tournament::MIN_MOVE_GAP;
use crate::game::types::{GameState, Move, Player};

// ─── Mock app / IPC plumbing ────────────────────────────────────────────────

/// Same command set and managed state as production `lib.rs::run()`, minus
/// plugins and the `setup` hook (those need a real OS window / app data dir).
/// The DB is wired the same way (`Mutex<Connection>` managed state) because
/// `run_local_tournament` and `get_match_replay` fetch it from there, exactly
/// like production does via `app.try_state::<Mutex<Connection>>()`.
fn build_app() -> App<MockRuntime> {
    let conn: Connection = db::init_in_memory().expect("in-memory sqlite for tests");
    mock_builder()
        .manage(AgentRegistry::new())
        .manage(crate::agents::python_commands::PythonAgentRegistry::new())
        .manage(crate::game::tournament::RunningTournaments::default())
        .manage(Mutex::new(conn))
        // Fully-qualified paths (rather than `use`-imported bare names): the
        // hidden `__cmd__*` macro `#[tauri::command]` generates alongside
        // each function is only reliably resolved this way from a module
        // that isn't the crate root.
        .invoke_handler(tauri::generate_handler![
            crate::agents::commands::list_agents,
            crate::agents::python_commands::start_python_agent_session,
            crate::agents::commands::start_agent_session,
            crate::agents::commands::request_move,
            crate::agents::commands::stop_agent_session,
            crate::agents::commands::start_custom_model_session,
            crate::agents::commands::execute_ast_turn,
            crate::game::tournament::run_local_tournament,
            crate::game::tournament::cancel_local_tournament,
            crate::game::tournament::get_match_replay,
        ])
        // The REAL context (same macro `lib.rs::run()` uses), not
        // `mock_context(noop_assets())`: only `generate_context!()` carries
        // the compiled ACL manifest that allows our app commands — a hand-
        // built mock context resolves every command as "Plugin not found"
        // (empty ACL) and every IPC call is rejected before it even reaches
        // the handler.
        .build(tauri::generate_context!())
        .expect("failed to build mock app")
}

fn new_webview(app: &App<MockRuntime>) -> WebviewWindow<MockRuntime> {
    WebviewWindowBuilder::new(app, "main", Default::default())
        .build()
        .expect("failed to create mock webview")
}

/// Raw IPC round-trip: exactly what `@tauri-apps/api`'s `invoke()` does on
/// the JS side, translated to Rust. `args` uses the same camelCase keys the
/// frontend sends (Tauri commands rename snake_case Rust params to camelCase
/// by default), e.g. `json!({ "irJson": "..." })`.
fn invoke(webview: &WebviewWindow<MockRuntime>, cmd: &str, args: Value) -> Result<InvokeResponseBody, Value> {
    tauri::test::get_ipc_response(
        webview,
        InvokeRequest {
            cmd: cmd.into(),
            callback: CallbackFn(0),
            error: CallbackFn(1),
            // The webview's "local" origin, which is what makes our custom
            // app commands reachable at all: this project defines no
            // `permissions/` manifest for its own commands (only for
            // plugins, in capabilities/default.json), so Tauri only skips
            // the ACL check for LOCAL-origin requests (see `is_local_url` /
            // `on_message` in tauri's webview module) — any other origin,
            // including the wrong `tauri://`/`http://` scheme for this OS,
            // is treated as non-local and gets rejected with "Plugin not
            // found" before it ever reaches the command handler.
            url: if cfg!(any(windows, target_os = "android")) { "http://tauri.localhost" } else { "tauri://localhost" }
                .parse()
                .unwrap(),
            body: args.into(),
            headers: Default::default(),
            invoke_key: INVOKE_KEY.to_string(),
        },
    )
}

/// Invokes `cmd`, expecting success, and deserializes the response as `T`.
fn invoke_ok<T: DeserializeOwned>(webview: &WebviewWindow<MockRuntime>, cmd: &str, args: Value) -> T {
    match invoke(webview, cmd, args) {
        Ok(body) => body.deserialize::<T>().unwrap_or_else(|e| panic!("{cmd}: response did not deserialize as expected: {e}")),
        Err(e) => panic!("{cmd} returned an error, expected success: {e}"),
    }
}

/// Invokes `cmd`, expecting an `Err(String)` (every command here maps its
/// errors to a plain string), and returns it. Panics if it unexpectedly
/// succeeded.
fn invoke_err(webview: &WebviewWindow<MockRuntime>, cmd: &str, args: Value) -> String {
    match invoke(webview, cmd, args) {
        Ok(body) => panic!("{cmd} unexpectedly succeeded: {:?}", body.deserialize::<Value>()),
        Err(e) => e.as_str().map(str::to_string).unwrap_or_else(|| e.to_string()),
    }
}

// ─── IR fixtures (built from the real types, not hand-typed JSON) ─────────────

fn node(id: &str, kind: IrNodeKind) -> IrNode {
    IrNode { id: id.into(), kind }
}

fn edge(from: &str, to: &str, port: &str) -> IrEdge {
    IrEdge { from: from.into(), to: to.into(), to_port: port.into() }
}

/// A trivially valid model: a single `random_move` root. Fast (no search or
/// rollouts), used everywhere this suite only cares about IPC plumbing.
fn random_move_model(name: &str, signed_by: Option<SignedBy>) -> IrModel {
    IrModel {
        version: IR_VERSION,
        name: name.into(),
        signed_by,
        root: "a".into(),
        nodes: vec![node("a", IrNodeKind::RandomMove)],
        edges: vec![],
    }
}

fn signer(user_id: &str, display_name: &str) -> SignedBy {
    SignedBy { user_id: user_id.into(), display_name: display_name.into() }
}

fn cyclic_model() -> IrModel {
    IrModel {
        version: IR_VERSION,
        name: "cyclic".into(),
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
    }
}

fn out_of_range_model() -> IrModel {
    // Evaluator points are validated to 0..=10000.
    IrModel {
        version: IR_VERSION,
        name: "too many points".into(),
        signed_by: None,
        root: "a".into(),
        nodes: vec![node("a", IrNodeKind::PriorityList), node("b", IrNodeKind::EvalCenters { points: 99_999 })],
        edges: vec![],
    }
}

fn ir_json(model: &IrModel) -> String {
    serde_json::to_string(model).unwrap()
}

// ─── start_custom_model_session ────────────────────────────────────────────

#[test]
fn start_custom_model_session_accepts_a_valid_signed_model() {
    let app = build_app();
    let webview = new_webview(&app);
    let model = random_move_model("Corner Hawk", Some(signer("u-ada", "Ada")));
    let session_id: String = invoke_ok(&webview, "start_custom_model_session", json!({ "irJson": ir_json(&model) }));
    assert!(!session_id.is_empty());
}

#[test]
fn start_custom_model_session_accepts_unsigned_ir_for_test_play() {
    let app = build_app();
    let webview = new_webview(&app);
    let model = random_move_model("Untitled", None);
    let session_id: String = invoke_ok(&webview, "start_custom_model_session", json!({ "irJson": ir_json(&model) }));
    assert!(!session_id.is_empty());
}

#[test]
fn start_custom_model_session_rejects_malformed_json() {
    let app = build_app();
    let webview = new_webview(&app);
    let err = invoke_err(&webview, "start_custom_model_session", json!({ "irJson": "not json at all" }));
    assert!(!err.is_empty());
}

#[test]
fn start_custom_model_session_rejects_a_cyclic_graph() {
    let app = build_app();
    let webview = new_webview(&app);
    let err = invoke_err(&webview, "start_custom_model_session", json!({ "irJson": ir_json(&cyclic_model()) }));
    assert!(err.to_lowercase().contains("cycl"), "expected the error to name the cycle, got: {err}");
}

#[test]
fn start_custom_model_session_rejects_an_out_of_range_param() {
    let app = build_app();
    let webview = new_webview(&app);
    let err = invoke_err(&webview, "start_custom_model_session", json!({ "irJson": ir_json(&out_of_range_model()) }));
    assert!(!err.is_empty());
}

// ─── request_move / stop_agent_session ─────────────────────────────────────

fn game_state_json(state: &GameState) -> Value {
    serde_json::to_value(state).unwrap()
}

#[test]
fn request_move_over_ipc_returns_a_legal_move_respecting_the_active_sub_board() {
    let app = build_app();
    let webview = new_webview(&app);
    let model = random_move_model("Any", None);
    let session_id: String = invoke_ok(&webview, "start_custom_model_session", json!({ "irJson": ir_json(&model) }));

    let mut state = GameState::initial();
    state.active_sb = Some(6);
    let mv: Move = invoke_ok(
        &webview,
        "request_move",
        json!({ "sessionId": session_id, "gameState": game_state_json(&state), "deadlineMs": 2000 }),
    );
    assert_eq!(mv.sb, 6);
    assert!(legal_moves(&state).contains(&mv));
}

#[test]
fn request_move_over_ipc_works_with_free_choice_and_no_explicit_deadline() {
    let app = build_app();
    let webview = new_webview(&app);
    let model = random_move_model("Any", None);
    let session_id: String = invoke_ok(&webview, "start_custom_model_session", json!({ "irJson": ir_json(&model) }));

    let state = GameState::initial(); // active_sb: None, free choice
    // deadlineMs omitted entirely — request_move's Rust param is `Option<u64>`.
    let mv: Move = invoke_ok(&webview, "request_move", json!({ "sessionId": session_id, "gameState": game_state_json(&state) }));
    assert!(legal_moves(&state).contains(&mv));
}

#[test]
fn request_move_over_ipc_on_an_unknown_session_errs() {
    let app = build_app();
    let webview = new_webview(&app);
    let state = GameState::initial();
    let err = invoke_err(
        &webview,
        "request_move",
        json!({ "sessionId": "s_does_not_exist", "gameState": game_state_json(&state), "deadlineMs": 500 }),
    );
    assert!(!err.is_empty());
}

#[test]
fn stop_agent_session_then_request_move_errs() {
    let app = build_app();
    let webview = new_webview(&app);
    let model = random_move_model("Any", None);
    let session_id: String = invoke_ok(&webview, "start_custom_model_session", json!({ "irJson": ir_json(&model) }));

    let _: Value = invoke_ok(&webview, "stop_agent_session", json!({ "sessionId": session_id }));

    let state = GameState::initial();
    let err = invoke_err(&webview, "request_move", json!({ "sessionId": session_id, "gameState": game_state_json(&state), "deadlineMs": 500 }));
    assert!(!err.is_empty());
}

// ─── execute_ast_turn ───────────────────────────────────────────────────────
//
// Stateless: unlike start_custom_model_session/request_move, there is no
// session to open first.

/// `if_then_else(test = can_win_now, then = play_center, otherwise = play_corner)`.
/// A v2 model (uses v2-only node kinds), used across the tests below.
fn if_then_else_v2_model() -> IrModel {
    IrModel {
        version: IR_VERSION,
        name: "rule".into(),
        signed_by: None,
        root: "rule".into(),
        nodes: vec![
            node("rule", IrNodeKind::IfThenElse),
            node("sense", IrNodeKind::CanWinNow),
            node("then_move", IrNodeKind::PlayCenter),
            node("else_move", IrNodeKind::PlayCorner),
        ],
        edges: vec![
            edge("sense", "rule", "test"),
            edge("then_move", "rule", "then"),
            edge("else_move", "rule", "otherwise"),
        ],
    }
}

#[test]
fn execute_ast_turn_over_ipc_returns_a_legal_move_respecting_the_active_sub_board() {
    let app = build_app();
    let webview = new_webview(&app);
    let model = if_then_else_v2_model();
    let mut state = GameState::initial();
    state.active_sb = Some(6);
    let mv: Move = invoke_ok(
        &webview,
        "execute_ast_turn",
        json!({ "irJson": ir_json(&model), "gameState": game_state_json(&state), "deadlineMs": 1000 }),
    );
    assert_eq!(mv.sb, 6);
    assert!(legal_moves(&state).contains(&mv));
}

#[test]
fn execute_ast_turn_over_ipc_works_with_deadline_ms_omitted_entirely() {
    let app = build_app();
    let webview = new_webview(&app);
    let model = random_move_model("Any", None);
    let state = GameState::initial();
    // deadlineMs omitted entirely — execute_ast_turn's Rust param is `Option<u64>`.
    let mv: Move = invoke_ok(&webview, "execute_ast_turn", json!({ "irJson": ir_json(&model), "gameState": game_state_json(&state) }));
    assert!(legal_moves(&state).contains(&mv));
}

#[test]
fn execute_ast_turn_over_ipc_rejects_malformed_json() {
    let app = build_app();
    let webview = new_webview(&app);
    let state = GameState::initial();
    let err = invoke_err(&webview, "execute_ast_turn", json!({ "irJson": "not json at all", "gameState": game_state_json(&state) }));
    assert!(!err.is_empty());
}

#[test]
fn execute_ast_turn_over_ipc_rejects_a_cyclic_graph() {
    let app = build_app();
    let webview = new_webview(&app);
    let state = GameState::initial();
    let err = invoke_err(&webview, "execute_ast_turn", json!({ "irJson": ir_json(&cyclic_model()), "gameState": game_state_json(&state) }));
    assert!(err.to_lowercase().contains("cycl"), "expected the error to name the cycle, got: {err}");
}

#[test]
fn execute_ast_turn_over_ipc_rejects_an_out_of_range_param() {
    let app = build_app();
    let webview = new_webview(&app);
    let state = GameState::initial();
    let err = invoke_err(&webview, "execute_ast_turn", json!({ "irJson": ir_json(&out_of_range_model()), "gameState": game_state_json(&state) }));
    assert!(!err.is_empty());
}

#[test]
fn execute_ast_turn_over_ipc_rejects_a_v2_node_kind_inside_a_v1_model() {
    let app = build_app();
    let webview = new_webview(&app);
    let mut model = if_then_else_v2_model();
    model.version = 1;
    let state = GameState::initial();
    let err = invoke_err(&webview, "execute_ast_turn", json!({ "irJson": ir_json(&model), "gameState": game_state_json(&state) }));
    assert!(!err.is_empty());
}

// ─── Built-in agents over IPC (regression guard) ───────────────────────────

#[test]
fn list_agents_over_ipc_returns_the_builtin_catalog() {
    let app = build_app();
    let webview = new_webview(&app);
    let agents: Vec<AgentMeta> = invoke_ok(&webview, "list_agents", json!({}));
    let ids: Vec<&str> = agents.iter().map(|a| a.id.as_str()).collect();
    for expected in ["builtin.flat_mc.easy", "builtin.minimax.medium", "builtin.minimax.hard"] {
        assert!(ids.contains(&expected), "missing {expected} in {ids:?}");
    }
}

#[test]
fn start_agent_session_and_request_move_still_work_over_ipc_for_builtins() {
    let app = build_app();
    let webview = new_webview(&app);
    let session_id: String = invoke_ok(&webview, "start_agent_session", json!({ "agentId": "builtin.flat_mc.easy" }));
    assert!(!session_id.is_empty());

    let state = GameState::initial();
    let mv: Move = invoke_ok(&webview, "request_move", json!({ "sessionId": session_id, "gameState": game_state_json(&state), "deadlineMs": 2000 }));
    assert!(legal_moves(&state).contains(&mv));
}

#[test]
fn start_agent_session_rejects_an_unknown_agent_id() {
    let app = build_app();
    let webview = new_webview(&app);
    let err = invoke_err(&webview, "start_agent_session", json!({ "agentId": "builtin.does_not_exist" }));
    assert!(!err.is_empty());
}

// ─── run_local_tournament (async command) + events ─────────────────────────

fn models_json(models: &[(&str, IrModel)]) -> Value {
    json!(models.iter().map(|(id, m)| json!({ "id": id, "irJson": ir_json(m) })).collect::<Vec<_>>())
}

#[test]
fn run_local_tournament_over_ipc_returns_a_well_shaped_summary() {
    let app = build_app();
    let webview = new_webview(&app);
    let models = [
        ("rnd", random_move_model("Rnd", Some(signer("u-ada", "Ada")))),
        ("center", random_move_model("Center", None)), // name only matters for IR validity here
        ("guarded", random_move_model("Guarded", None)),
    ];
    let n = models.len();

    let summary: Value = invoke_ok(&webview, "run_local_tournament", json!({ "models": models_json(&models) }));

    for key in ["tournamentId", "outcome", "gamesPerPairing", "totalMatches", "standings", "matches"] {
        assert!(summary.get(key).is_some(), "TournamentSummary is missing {key}: {summary}");
    }
    // No gamesPerPairing sent: series of the default 10 games.
    assert_eq!(summary["gamesPerPairing"].as_u64().unwrap(), 10);
    assert_eq!(summary["totalMatches"].as_u64().unwrap(), (10 * n * (n - 1) / 2) as u64);
    let matches = summary["matches"].as_array().unwrap();
    assert_eq!(matches.len(), 10 * n * (n - 1) / 2);
    for m in matches {
        for key in ["matchId", "modelXId", "modelOId", "gameIndex", "result"] {
            assert!(m.get(key).is_some(), "match summary missing {key}: {m}");
        }
        assert!(["x_wins", "o_wins", "draw"].contains(&m["result"].as_str().unwrap()));
    }

    let standings = summary["standings"].as_array().unwrap();
    assert_eq!(standings.len(), n);
    let mut sum_wins = 0u64;
    let mut sum_losses = 0u64;
    for s in standings {
        for key in ["modelId", "name", "signedBy", "wins", "losses", "draws"] {
            assert!(s.get(key).is_some(), "standing missing {key}: {s}");
        }
        let w = s["wins"].as_u64().unwrap();
        let l = s["losses"].as_u64().unwrap();
        let d = s["draws"].as_u64().unwrap();
        assert_eq!(w + l + d, 10 * (n as u64 - 1), "standing for {} doesn't sum to N*(n-1): {s}", s["modelId"]);
        sum_wins += w;
        sum_losses += l;
    }
    assert_eq!(sum_wins, sum_losses, "every decisive match is one win and one loss");
    // "rnd" was given a `signed_by`; the other two were not.
    let rnd = standings.iter().find(|s| s["modelId"] == "rnd").unwrap();
    assert_eq!(rnd["signedBy"], json!({ "user_id": "u-ada", "display_name": "Ada" }));
    let center = standings.iter().find(|s| s["modelId"] == "center").unwrap();
    assert!(center["signedBy"].is_null());
}

#[test]
fn run_local_tournament_events_are_well_shaped_and_at_least_16ms_apart() {
    use std::sync::{Arc, Mutex as StdMutex};

    let app = build_app();
    let webview = new_webview(&app);
    let models = [("a", random_move_model("A", None)), ("b", random_move_model("B", None))];

    // Register listeners BEFORE invoking, so no early event is lost — the
    // same ordering the frontend's `tournamentService.subscribe` documents.
    let progress: Arc<StdMutex<Vec<Value>>> = Arc::new(StdMutex::new(Vec::new()));
    let moves: Arc<StdMutex<Vec<(Value, Instant)>>> = Arc::new(StdMutex::new(Vec::new()));
    {
        let progress = progress.clone();
        app.listen_any("tournament-progress", move |e| {
            progress.lock().unwrap().push(serde_json::from_str(e.payload()).unwrap());
        });
    }
    {
        let moves = moves.clone();
        app.listen_any("tournament-move", move |e| {
            moves.lock().unwrap().push((serde_json::from_str(e.payload()).unwrap(), Instant::now()));
        });
    }

    let summary: Value = invoke_ok(&webview, "run_local_tournament", json!({ "models": models_json(&models) }));
    let total_matches = summary["totalMatches"].as_u64().unwrap();

    let progress = progress.lock().unwrap();
    // One "started" and one "ended" per match.
    let started = progress.iter().filter(|e| e["status"] == "started").count() as u64;
    let ended = progress.iter().filter(|e| e["status"] == "ended").count() as u64;
    assert_eq!(started, total_matches);
    assert_eq!(ended, total_matches);
    for e in progress.iter() {
        for key in ["tournamentId", "matchId", "status", "modelXId", "modelOId", "gameIndex", "result", "moveTimingsMs", "timedOutMoves", "completed", "total"] {
            assert!(e.get(key).is_some(), "tournament-progress missing {key}: {e}");
        }
        assert_eq!(e["total"].as_u64().unwrap(), total_matches);
    }
    // `completed` only increases and reaches `total` on the very last "ended".
    let completed_values: Vec<u64> = progress.iter().filter(|e| e["status"] == "ended").map(|e| e["completed"].as_u64().unwrap()).collect();
    let mut sorted = completed_values.clone();
    sorted.sort_unstable();
    assert_eq!(completed_values, sorted, "completed counters must be non-decreasing across `ended` events");
    assert_eq!(*completed_values.last().unwrap(), total_matches);

    let moves = moves.lock().unwrap();
    assert!(!moves.is_empty(), "a 2-model tournament must play at least one move");
    for (payload, _) in moves.iter() {
        for key in ["tournamentId", "matchId", "gameIndex", "moveNumber", "player", "move", "board", "elapsedMs"] {
            assert!(payload.get(key).is_some(), "tournament-move missing {key}: {payload}");
        }
        assert!(payload["move"].get("sb").is_some() && payload["move"].get("cell").is_some());
        let board: GameState = serde_json::from_value(payload["board"].clone()).expect("board must deserialize as a real GameState");
        assert!(board.history.is_empty(), "board.history must always be empty in tournament-move events");
    }

    // Spacing is enforced by ONE shared throttle across every worker, so it
    // holds over the whole interleaved stream, not just within one match.
    for pair in moves.windows(2) {
        let gap = pair[1].1.duration_since(pair[0].1);
        assert!(gap + Duration::from_millis(2) >= MIN_MOVE_GAP, "moves {:?} were only {gap:?} apart (min {MIN_MOVE_GAP:?})", (pair[0].0["matchId"].clone(), pair[1].0["matchId"].clone()));
    }
}

#[test]
fn run_local_tournament_rejects_bad_inputs_and_persists_nothing() {
    let app = build_app();
    let webview = new_webview(&app);

    let one = [("solo", random_move_model("Solo", None))];
    assert!(!invoke_err(&webview, "run_local_tournament", json!({ "models": models_json(&one) })).is_empty());

    let too_many: Vec<(&str, IrModel)> = (0..21).map(|i| (Box::leak(format!("m{i}").into_boxed_str()) as &str, random_move_model("M", None))).collect();
    assert!(!invoke_err(&webview, "run_local_tournament", json!({ "models": models_json(&too_many) })).is_empty());

    let dup = [("x", random_move_model("A", None)), ("x", random_move_model("B", None))];
    assert!(!invoke_err(&webview, "run_local_tournament", json!({ "models": models_json(&dup) })).is_empty());

    let empty_id = [("", random_move_model("A", None)), ("b", random_move_model("B", None))];
    assert!(!invoke_err(&webview, "run_local_tournament", json!({ "models": models_json(&empty_id) })).is_empty());

    let invalid = [("a", random_move_model("A", None)), ("bad", cyclic_model())];
    assert!(!invoke_err(&webview, "run_local_tournament", json!({ "models": models_json(&invalid) })).is_empty());

    let pair = [("a", random_move_model("A", None)), ("b", random_move_model("B", None))];
    let err = invoke_err(&webview, "run_local_tournament", json!({ "models": models_json(&pair), "gamesPerPairing": 9 }));
    assert!(err.contains("10"), "series below the minimum must name it: {err}");
    assert!(!invoke_err(&webview, "run_local_tournament", json!({ "models": models_json(&pair), "gamesPerPairing": 101 })).is_empty());

    // None of the above should have started (let alone persisted) a match.
    let conn = app.state::<Mutex<Connection>>();
    let conn = conn.lock().unwrap();
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM tournament_match_replays", [], |r| r.get(0)).unwrap();
    assert_eq!(count, 0);
}

// ─── get_match_replay ───────────────────────────────────────────────────────

#[test]
fn get_match_replay_over_ipc_roundtrips_a_legal_alternating_game() {
    let app = build_app();
    let webview = new_webview(&app);
    let models = [("a", random_move_model("A", None)), ("b", random_move_model("B", None))];
    let summary: Value = invoke_ok(&webview, "run_local_tournament", json!({ "models": models_json(&models) }));
    let match_id = summary["matches"][0]["matchId"].as_str().unwrap().to_string();
    let expected_result = summary["matches"][0]["result"].as_str().unwrap().to_string();

    let replay: Value = invoke_ok(&webview, "get_match_replay", json!({ "matchId": match_id }));
    for key in ["id", "tournamentId", "modelXId", "modelOId", "result", "moves"] {
        assert!(replay.get(key).is_some(), "replay missing {key}: {replay}");
    }
    assert_eq!(replay["result"], expected_result);

    let moves = replay["moves"].as_array().unwrap();
    assert!(!moves.is_empty());
    let mut state = GameState::initial();
    for (i, mv) in moves.iter().enumerate() {
        let expected_player = if i % 2 == 0 { "X" } else { "O" };
        assert_eq!(mv["player"], expected_player, "move {i} should be played by {expected_player}: {mv}");
        let m = Move { sb: mv["sb"].as_u64().unwrap() as usize, cell: mv["cell"].as_u64().unwrap() as usize };
        assert!(legal_moves(&state).contains(&m), "move {i} ({m:?}) is illegal in the replayed position");
        state = apply_move(&state, m);
    }
    let final_result = match crate::game::rules::game_result(&state) {
        Some(crate::game::types::SubBoardResult::X) => "x_wins",
        Some(crate::game::types::SubBoardResult::O) => "o_wins",
        Some(crate::game::types::SubBoardResult::Draw) | None => "draw",
    };
    assert_eq!(final_result, expected_result, "replaying every move should reach the declared result");
}

#[test]
fn get_match_replay_over_ipc_on_an_unknown_id_errs() {
    let app = build_app();
    let webview = new_webview(&app);
    let err = invoke_err(&webview, "get_match_replay", json!({ "matchId": "does-not-exist" }));
    assert!(!err.is_empty());
}

/// Sanity check for `run_local_tournament_events_are_well_shaped_and_at_least_16ms_apart`
/// and the `dup`/`too_many` fixtures above: `Player` must round-trip the same
/// way the wire events use it ("X"/"O").
#[test]
fn player_serializes_as_plain_x_or_o() {
    assert_eq!(serde_json::to_value(Player::X).unwrap(), json!("X"));
    assert_eq!(serde_json::to_value(Player::O).unwrap(), json!("O"));
}

/// The ten seed models (apps/desktop/src/dev/tournamentSeedModels.ts) played as
/// a full round robin of 10-game series through `run_local_tournament`. Slow (every move is paced
/// by MIN_MOVE_GAP), so it is opt-in:
/// `cargo test seed_models_tournament -- --ignored --nocapture`.
#[test]
#[ignore = "full 450-match tournament; run explicitly"]
fn seed_models_tournament_runs_a_full_round_robin() {
    let seeds: Vec<Value> =
        serde_json::from_str(include_str!("../../tests/fixtures/tournament_seed_models.json")).unwrap();
    let models: Vec<Value> = seeds
        .iter()
        .enumerate()
        .map(|(i, ir)| json!({ "id": format!("seed_{i}"), "irJson": ir.to_string() }))
        .collect();
    let n = models.len();
    assert_eq!(n, 10);

    let app = build_app();
    let webview = new_webview(&app);
    let started = Instant::now();
    let summary: Value = invoke_ok(&webview, "run_local_tournament", json!({ "models": models }));
    let elapsed = started.elapsed();

    assert_eq!(summary["totalMatches"].as_u64().unwrap(), (10 * n * (n - 1) / 2) as u64);
    let mut standings = summary["standings"].as_array().unwrap().clone();
    assert_eq!(standings.len(), n);
    let (mut sum_wins, mut sum_losses) = (0, 0);
    for s in &standings {
        let (w, l, d) = (s["wins"].as_u64().unwrap(), s["losses"].as_u64().unwrap(), s["draws"].as_u64().unwrap());
        assert_eq!(w + l + d, 10 * (n as u64 - 1), "standing does not sum to N*(n-1): {s}");
        sum_wins += w;
        sum_losses += l;
    }
    assert_eq!(sum_wins, sum_losses);

    // Every match must have a stored, replayable move list.
    for m in summary["matches"].as_array().unwrap() {
        let replay: Value = invoke_ok(&webview, "get_match_replay", json!({ "matchId": m["matchId"] }));
        assert!(!replay["moves"].as_array().unwrap().is_empty(), "empty replay for {m}");
    }

    standings.sort_by_key(|s| std::cmp::Reverse(3 * s["wins"].as_u64().unwrap() + s["draws"].as_u64().unwrap()));
    println!("\n{:<24} {:>3} {:>3} {:>3} {:>4}", "model", "W", "L", "D", "pts");
    for s in &standings {
        let (w, l, d) = (s["wins"].as_u64().unwrap(), s["losses"].as_u64().unwrap(), s["draws"].as_u64().unwrap());
        println!("{:<24} {:>3} {:>3} {:>3} {:>4}", s["name"].as_str().unwrap(), w, l, d, 3 * w + d);
    }
    println!("{} matches in {:.1}s", n * (n - 1), elapsed.as_secs_f64());
}
