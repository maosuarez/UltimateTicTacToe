//! Cross-language contract checks: the shared JSON fixtures in
//! `/test-vectors/ipc/` are checked here from the Rust side (types and, where
//! meaningful, the real command), and independently from the TypeScript side
//! in `apps/desktop/src/services/native/__tests__/ipcContract.test.ts` against
//! `@ultimate-tricki/types`. Both suites reading the SAME files is the point:
//! if the wire shape ever drifts, one side (usually this one, since Rust owns
//! the actual serialization) breaks first, before it reaches the frontend.
//!
//! Fixture paths are relative to this file: `src/ipc_tests/contract.rs` is 5
//! directories below the repo root (`src-tauri/src/ipc_tests` -> `src-tauri`
//! -> `desktop` -> `apps` -> repo root).

use serde::Deserialize;
use serde_json::Value;

use super::{build_app, invoke, invoke_ok, new_webview};
use crate::agents::executor::{AgentMove, PythonAgentError, PythonAgentErrorKind, PythonMoveRequest};
use crate::db::MatchReplay;
use crate::game::types::{GameState, Move};

const START_CUSTOM_MODEL_SESSION_ARGS: &str = include_str!("../../../../../test-vectors/ipc/start_custom_model_session.args.json");
const REQUEST_MOVE_ARGS: &str = include_str!("../../../../../test-vectors/ipc/request_move.args.json");
const EXECUTE_AST_TURN_ARGS: &str = include_str!("../../../../../test-vectors/ipc/execute_ast_turn.args.json");
const EXECUTE_AST_TURN_RESULT: &str = include_str!("../../../../../test-vectors/ipc/execute_ast_turn.result.json");
const MOVE_HASH_VECTORS: &str = include_str!("../../../../../test-vectors/move-hash.json");
const TOURNAMENT_PROGRESS_EVENT: &str = include_str!("../../../../../test-vectors/ipc/tournament-progress.event.json");
const TOURNAMENT_MOVE_EVENT: &str = include_str!("../../../../../test-vectors/ipc/tournament-move.event.json");
const TOURNAMENT_SUMMARY: &str = include_str!("../../../../../test-vectors/ipc/tournament-summary.json");
const TOURNAMENT_SUMMARY_CANCELLED: &str = include_str!("../../../../../test-vectors/ipc/tournament-summary.cancelled.json");
const CANCEL_LOCAL_TOURNAMENT_ARGS: &str = include_str!("../../../../../test-vectors/ipc/cancel_local_tournament.args.json");
const CANCEL_LOCAL_TOURNAMENT_ERROR: &str = include_str!("../../../../../test-vectors/ipc/cancel_local_tournament.error.json");
const PYTHON_AGENT_MAKE_MOVE_ARGS: &str = include_str!("../../../../../test-vectors/ipc/python_agent_make_move.args.json");
const PYTHON_AGENT_MAKE_MOVE_RESULT: &str = include_str!("../../../../../test-vectors/ipc/python_agent_make_move.result.json");
const START_PYTHON_AGENT_SESSION_ARGS: &str = include_str!("../../../../../test-vectors/ipc/start_python_agent_session.args.json");
const PYTHON_AGENT_ERROR: &str = include_str!("../../../../../test-vectors/ipc/python_agent_error.json");
const MATCH_REPLAY: &str = include_str!("../../../../../test-vectors/ipc/match-replay.json");

fn sample(fixture: &str) -> Value {
    serde_json::from_str::<Value>(fixture).unwrap()["sample"].clone()
}

fn assert_keys(label: &str, value: &Value, keys: &[&str]) {
    let obj = value.as_object().unwrap_or_else(|| panic!("{label} is not a JSON object: {value}"));
    for k in keys {
        assert!(obj.contains_key(*k), "{label} is missing key `{k}`: {value}");
    }
}

// ─── start_custom_model_session.args.json ──────────────────────────────────

#[test]
fn fixture_start_custom_model_session_args_is_accepted_by_the_real_command() {
    let sample = sample(START_CUSTOM_MODEL_SESSION_ARGS);
    let ir_json = sample["irJson"].as_str().expect("sample.irJson must be a string");

    // Type-level: the embedded IR is a real, valid IrModel.
    crate::agents::custom_model::parse_ir(ir_json).expect("fixture IR must pass IrModel::validate");

    // Behavior-level: the real IPC command accepts these exact args.
    let app = build_app();
    let webview = new_webview(&app);
    let session_id: String = invoke_ok(&webview, "start_custom_model_session", serde_json::json!({ "irJson": ir_json }));
    assert!(!session_id.is_empty());
}

// ─── request_move.args.json ─────────────────────────────────────────────────

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RequestMoveArgsFixture {
    #[allow(dead_code)] // documents the field; a real id is substituted below
    session_id: String,
    game_state: GameState,
    deadline_ms: u64,
}

#[test]
fn fixture_request_move_args_game_state_is_a_real_game_state_the_command_accepts() {
    let sample = sample(REQUEST_MOVE_ARGS);
    let parsed: RequestMoveArgsFixture = serde_json::from_value(sample.clone()).expect("fixture must deserialize as {sessionId, gameState, deadlineMs}");
    assert_eq!(parsed.deadline_ms, 2000);
    assert_eq!(parsed.game_state.turn, crate::game::types::Player::X);

    // `sessionId` is a placeholder (per the fixture's own $schema note);
    // substitute a real one and confirm the real command accepts the shape.
    let app = build_app();
    let webview = new_webview(&app);
    let model = super::random_move_model("Any", None);
    let session_id: String = invoke_ok(&webview, "start_custom_model_session", serde_json::json!({ "irJson": super::ir_json(&model) }));

    let mut args = sample;
    args["sessionId"] = serde_json::json!(session_id);
    let mv: Move = invoke_ok(&webview, "request_move", args);
    assert!(crate::game::rules::legal_moves(&parsed.game_state).contains(&mv));
}

// ─── execute_ast_turn.args.json ─────────────────────────────────────────────

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ExecuteAstTurnArgsFixture {
    ir_json: String,
    game_state: GameState,
    deadline_ms: u64,
}

#[test]
fn fixture_execute_ast_turn_args_is_accepted_by_the_real_command() {
    let sample = sample(EXECUTE_AST_TURN_ARGS);
    let parsed: ExecuteAstTurnArgsFixture = serde_json::from_value(sample.clone())
        .expect("fixture must deserialize as {irJson, gameState, deadlineMs}");
    assert_eq!(parsed.deadline_ms, 2000);

    // Type-level: the embedded IR is a real, valid IrModel that actually uses a v2 node kind.
    crate::agents::custom_model::parse_ir(&parsed.ir_json).expect("fixture IR must pass IrModel::validate");
    let declared: serde_json::Value = serde_json::from_str(&parsed.ir_json).expect("irJson is JSON");
    assert_eq!(declared["version"], 2, "fixture must demonstrate execute_ast_turn accepting a v2 model");

    // Behavior-level: the real IPC command accepts these exact args and returns a legal move.
    let app = build_app();
    let webview = new_webview(&app);
    let turn: serde_json::Value = invoke_ok(&webview, "execute_ast_turn", sample);
    assert_eq!(turn, self::sample(EXECUTE_AST_TURN_RESULT));
    let mv: Move = serde_json::from_value(turn).expect("the result carries the move");
    assert!(crate::game::rules::legal_moves(&parsed.game_state).contains(&mv));
}

// ─── python_agent_make_move.{args,result}.json ──────────────────────────────

#[test]
fn fixture_python_agent_make_move_args_deserialize_as_the_ipc_request() {
    let sample = sample(PYTHON_AGENT_MAKE_MOVE_ARGS);
    assert_keys("python_agent_make_move args", &sample, &["sessionId", "gameState"]);

    let req: PythonMoveRequest = serde_json::from_value(sample["gameState"].clone()).expect("fixture gameState must deserialize as PythonMoveRequest");
    assert_eq!(req.active_subboard, Some([1, 2]));
    assert_eq!(req.player, -1);
    assert_eq!(req.valid_moves.len(), 9);
    assert_eq!(req.board[4][5], 1);
}

#[test]
fn fixture_python_agent_make_move_result_is_what_rust_serializes() {
    let mv = AgentMove { macro_row: 4, macro_col: 7 };
    assert_eq!(serde_json::to_value(mv).unwrap(), sample(PYTHON_AGENT_MAKE_MOVE_RESULT));
}

#[test]
fn start_python_agent_session_takes_the_fixture_args_and_rejects_paths() {
    let mut args = sample(START_PYTHON_AGENT_SESSION_ARGS);
    assert_keys("start_python_agent_session args", &args, &["agentName"]);
    args["agentName"] = serde_json::json!("../../tmp/evil");

    let app = build_app();
    let err = invoke(&new_webview(&app), "start_python_agent_session", args).err().expect("a path must be rejected");
    assert_eq!(err["kind"], "spawnFailed", "{err}");
    assert!(err["message"].as_str().unwrap().contains("path not allowed"), "{err}");
}

#[test]
fn fixture_python_agent_error_is_what_rust_serializes() {
    let mut err = PythonAgentError::new(PythonAgentErrorKind::AgentException, "ValueError: boom");
    err.stderr_tail = Some("Traceback (most recent call last): ...".into());
    assert_eq!(serde_json::to_value(err).unwrap(), sample(PYTHON_AGENT_ERROR));
}

// ─── tournament-progress.event.json ────────────────────────────────────────

#[test]
fn fixture_tournament_progress_event_shape() {
    let sample = sample(TOURNAMENT_PROGRESS_EVENT);
    let keys = ["tournamentId", "matchId", "status", "modelXId", "modelOId", "gameIndex", "result", "moveTimingsMs", "timedOutMoves", "completed", "total"];
    let started = &sample["started"];
    let ended = &sample["ended"];
    assert_keys("tournament-progress (started)", started, &keys);
    assert_keys("tournament-progress (ended)", ended, &keys);
    assert_eq!(started["status"], "started");
    assert!(started["result"].is_null(), "result must be null while a match is running");
    assert!(started["moveTimingsMs"].is_null());
    assert_eq!(ended["status"], "ended");
    assert_keys("moveTimingsMs", &ended["moveTimingsMs"], &["x", "o"]);
    assert!(started["timedOutMoves"].is_null());
    assert_keys("timedOutMoves", &ended["timedOutMoves"], &["x", "o"]);
    assert!(["x_wins", "o_wins", "draw"].contains(&ended["result"].as_str().unwrap()));
    // Same tournament/match/pairing on both ends of one match's lifecycle.
    for key in ["tournamentId", "matchId", "modelXId", "modelOId", "gameIndex", "total"] {
        assert_eq!(started[key], ended[key], "{key} must match between started/ended");
    }
}

// ─── tournament-move.event.json ────────────────────────────────────────────

#[test]
fn fixture_tournament_move_event_shape() {
    let sample = sample(TOURNAMENT_MOVE_EVENT);
    assert_keys("tournament-move", &sample, &["tournamentId", "matchId", "gameIndex", "moveNumber", "player", "move", "board", "elapsedMs"]);
    assert_keys("tournament-move.move", &sample["move"], &["sb", "cell"]);
    let _: Move = serde_json::from_value(sample["move"].clone()).expect("move must deserialize as a real Move");
    let board: GameState = serde_json::from_value(sample["board"].clone()).expect("board must deserialize as a real GameState");
    assert!(board.history.is_empty(), "board.history is always empty in tournament-move events");
}

// ─── tournament-summary.json ────────────────────────────────────────────────

#[test]
fn fixture_tournament_summary_shape() {
    assert_summary_shape(&sample(TOURNAMENT_SUMMARY), "completed");
    let cancelled = sample(TOURNAMENT_SUMMARY_CANCELLED);
    assert_summary_shape(&cancelled, "cancelled");
    assert!((cancelled["matches"].as_array().unwrap().len() as u64) < cancelled["totalMatches"].as_u64().unwrap());
}

#[test]
fn cancel_local_tournament_takes_the_fixture_args_and_rejects_unknown_ids() {
    let app = build_app();
    let webview = new_webview(&app);
    let err = invoke(&webview, "cancel_local_tournament", sample(CANCEL_LOCAL_TOURNAMENT_ARGS)).unwrap_err();
    assert_eq!(err, sample(CANCEL_LOCAL_TOURNAMENT_ERROR));
}

fn assert_summary_shape(sample: &Value, outcome: &str) {
    assert_eq!(sample["outcome"], outcome);
    assert_keys("TournamentSummary", sample, &["tournamentId", "outcome", "gamesPerPairing", "totalMatches", "standings", "matches"]);

    let standings = sample["standings"].as_array().unwrap();
    assert!(!standings.is_empty());
    for s in standings {
        assert_keys("standing", s, &["modelId", "name", "signedBy", "wins", "losses", "draws"]);
        assert!(s["signedBy"].is_null() || s["signedBy"].is_object(), "signedBy must be null or an object: {s}");
        if let Some(signed) = s["signedBy"].as_object() {
            assert!(signed.contains_key("user_id") && signed.contains_key("display_name"), "signedBy must be {{user_id, display_name}} (snake_case): {s}");
        }
    }

    let matches = sample["matches"].as_array().unwrap();
    assert!(!matches.is_empty());
    for m in matches {
        assert_keys("match summary", m, &["matchId", "modelXId", "modelOId", "gameIndex", "result"]);
        assert!(["x_wins", "o_wins", "draw"].contains(&m["result"].as_str().unwrap()));
    }
}

// ─── match-replay.json ──────────────────────────────────────────────────────

#[test]
fn fixture_match_replay_deserializes_as_a_real_match_replay() {
    let sample = sample(MATCH_REPLAY);
    let replay: MatchReplay = serde_json::from_value(sample).expect("fixture must deserialize as a real MatchReplay");
    assert!(!replay.moves.is_empty());
    // X moves first and players strictly alternate.
    for (i, mv) in replay.moves.iter().enumerate() {
        let expected = if i % 2 == 0 { crate::game::types::Player::X } else { crate::game::types::Player::O };
        assert_eq!(mv.player, expected, "move {i} should be played by {expected:?}");
    }
}

// ─── Online verification ──────────────────────────────────────────────────────

/// The hash two devices compare is defined once, for TS, SQL and Rust.
#[test]
fn move_hash_vectors_are_the_sha256_of_the_documented_text() {
    use sha2::{Digest, Sha256};
    #[derive(Deserialize)]
    struct Case {
        name: String,
        moves: Vec<Move>,
        winner: String,
        hash: String,
    }
    let vectors: serde_json::Value = serde_json::from_str(MOVE_HASH_VECTORS).unwrap();
    let cases: Vec<Case> = serde_json::from_value(vectors["cases"].clone()).unwrap();
    assert!(!cases.is_empty());
    for case in cases {
        let digits: String = case.moves.iter().map(|m| format!("{}{}", m.sb, m.cell)).collect();
        let hash = Sha256::digest(format!("{digits}:{}", case.winner));
        assert_eq!(format!("{hash:x}"), case.hash, "{}", case.name);
    }
}

/// Devices only verify each other's games under the same budget semantics, so
/// the version the frontend reports must be the engine's.
#[test]
fn match_replay_fixture_carries_the_current_budget_version() {
    let replay = sample(include_str!("../../../../../test-vectors/ipc/match-replay.json"));
    assert_eq!(replay["budgetVersion"], crate::agents::custom_model::BUDGET_VERSION);
}
