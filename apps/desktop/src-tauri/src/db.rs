//! Embedded SQLite persistence (openspec change `ai-engineer-mvp`, Decision 5).
//!
//! `init` opens (or creates) `tricki.db` in the app data directory and applies
//! the idempotent schema. The connection is managed as Tauri state
//! (`Mutex<Connection>`) by the builder in `lib.rs`.

use std::path::Path;

use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use thiserror::Error;

use crate::game::types::Player;

const DB_FILE_NAME: &str = "tricki.db";

const SCHEMA_SQL: &str = "
CREATE TABLE IF NOT EXISTS tournament_match_replays (
  id            TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL,
  model_x_id    TEXT NOT NULL,
  model_o_id    TEXT NOT NULL,
  result        TEXT NOT NULL,  -- 'x_wins' | 'o_wins' | 'draw'
  moves_json    TEXT NOT NULL,  -- JSON array of { sb, cell, player }
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
";

/// Columns added after the first release, as (name, declaration). Existing rows
/// get the default.
const ADDED_REPLAY_COLUMNS: [(&str, &str); 3] = [
    ("seed", "INTEGER"),            // NULL: recorded before games had a seed
    ("budget_version", "INTEGER"),  // NULL: recorded before the node budget
    ("timed_out", "INTEGER NOT NULL DEFAULT 0"),
];

#[derive(Debug, Error)]
pub enum DbError {
    #[error("could not create app data directory: {0}")]
    Io(#[from] std::io::Error),
    #[error("database error: {0}")]
    Sqlite(#[from] rusqlite::Error),
    #[error("could not (de)serialize replay moves: {0}")]
    Json(#[from] serde_json::Error),
    #[error("match replay not found: {0}")]
    NotFound(String),
    #[error("corrupt replay row: {0}")]
    Corrupt(String),
    #[error("database is not available")]
    Unavailable,
}

// ─── Match replays ────────────────────────────────────────────────────────────

/// Outcome of a tournament match; stored in the `result` column.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MatchResult {
    XWins,
    OWins,
    Draw,
}

impl MatchResult {
    fn as_db_str(self) -> &'static str {
        match self {
            Self::XWins => "x_wins",
            Self::OWins => "o_wins",
            Self::Draw => "draw",
        }
    }

    fn from_db_str(s: &str) -> Option<Self> {
        match s {
            "x_wins" => Some(Self::XWins),
            "o_wins" => Some(Self::OWins),
            "draw" => Some(Self::Draw),
            _ => None,
        }
    }
}

/// One entry of the `moves_json` array.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct ReplayMove {
    pub sb: usize,
    pub cell: usize,
    pub player: Player,
}

/// A completed match with its full ordered move log.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchReplay {
    pub id: String,
    pub tournament_id: String,
    pub model_x_id: String,
    pub model_o_id: String,
    pub result: MatchResult,
    pub moves: Vec<ReplayMove>,
    /// Seed of the game. With the two models and `budget_version` it
    /// reproduces the moves; `None` in replays older than seeded games.
    pub seed: Option<u64>,
    /// `custom_model::BUDGET_VERSION` the game was played with.
    pub budget_version: Option<u32>,
    /// The safety time limit cut some move, so the game may not be reproducible.
    pub timed_out: bool,
}

pub fn insert_match_replay(conn: &Connection, replay: &MatchReplay) -> Result<(), DbError> {
    conn.execute(
        "INSERT INTO tournament_match_replays (id, tournament_id, model_x_id, model_o_id, result, moves_json,
                                               seed, budget_version, timed_out)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![
            replay.id,
            replay.tournament_id,
            replay.model_x_id,
            replay.model_o_id,
            replay.result.as_db_str(),
            serde_json::to_string(&replay.moves)?,
            // SQLite integers are signed; seeds have 53 bits.
            replay.seed.map(|s| s as i64),
            replay.budget_version,
            replay.timed_out,
        ],
    )?;
    Ok(())
}

pub fn get_match_replay(conn: &Connection, match_id: &str) -> Result<MatchReplay, DbError> {
    let (mut replay, result, moves_json) = conn
        .query_row(
            "SELECT id, tournament_id, model_x_id, model_o_id, result, moves_json, seed, budget_version, timed_out
             FROM tournament_match_replays WHERE id = ?1",
            params![match_id],
            |row| {
                let replay = MatchReplay {
                    id: row.get(0)?,
                    tournament_id: row.get(1)?,
                    model_x_id: row.get(2)?,
                    model_o_id: row.get(3)?,
                    result: MatchResult::Draw, // replaced below
                    moves: Vec::new(),         // replaced below
                    seed: row.get::<_, Option<i64>>(6)?.map(|s| s as u64),
                    budget_version: row.get(7)?,
                    timed_out: row.get(8)?,
                };
                Ok((replay, row.get::<_, String>(4)?, row.get::<_, String>(5)?))
            },
        )
        .optional()?
        .ok_or_else(|| DbError::NotFound(match_id.to_string()))?;

    replay.result = MatchResult::from_db_str(&result)
        .ok_or_else(|| DbError::Corrupt(format!("unknown result {result:?} for match {match_id}")))?;
    replay.moves = serde_json::from_str(&moves_json)?;
    Ok(replay)
}

/// Opens `<app_data_dir>/tricki.db`, creating the directory and file if
/// needed, and ensures the schema exists. Safe to call on every startup.
pub fn init(app_data_dir: &Path) -> Result<Connection, DbError> {
    std::fs::create_dir_all(app_data_dir)?;
    let conn = Connection::open(app_data_dir.join(DB_FILE_NAME))?;
    create_schema(&conn)?;
    Ok(conn)
}

/// In-memory database with the schema applied, for tests.
#[cfg(test)]
pub fn init_in_memory() -> Result<Connection, DbError> {
    let conn = Connection::open_in_memory()?;
    create_schema(&conn)?;
    Ok(conn)
}

fn create_schema(conn: &Connection) -> Result<(), DbError> {
    conn.execute_batch(SCHEMA_SQL)?;
    for (name, declaration) in ADDED_REPLAY_COLUMNS {
        let exists: bool = conn.query_row(
            "SELECT COUNT(*) > 0 FROM pragma_table_info('tournament_match_replays') WHERE name = ?1",
            [name],
            |row| row.get(0),
        )?;
        if !exists {
            conn.execute_batch(&format!("ALTER TABLE tournament_match_replays ADD COLUMN {name} {declaration};"))?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn table_exists(conn: &Connection) -> bool {
        conn.query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'tournament_match_replays'",
            [],
            |row| row.get::<_, i64>(0),
        )
        .map(|n| n == 1)
        .unwrap_or(false)
    }

    fn replay(id: &str, result: MatchResult) -> MatchReplay {
        MatchReplay {
            id: id.into(),
            tournament_id: "t1".into(),
            model_x_id: "a".into(),
            model_o_id: "b".into(),
            result,
            moves: vec![
                ReplayMove { sb: 4, cell: 0, player: Player::X },
                ReplayMove { sb: 0, cell: 8, player: Player::O },
                ReplayMove { sb: 8, cell: 3, player: Player::X },
            ],
            seed: Some((1 << 53) - 1),
            budget_version: Some(1),
            timed_out: true,
        }
    }

    fn memory_db() -> Connection {
        init_in_memory().unwrap()
    }

    #[test]
    fn replay_roundtrips_with_move_order_preserved() {
        let conn = memory_db();
        let original = replay("m1", MatchResult::XWins);
        insert_match_replay(&conn, &original).unwrap();
        assert_eq!(get_match_replay(&conn, "m1").unwrap(), original);
    }

    #[test]
    fn result_strings_match_the_schema_contract() {
        let conn = memory_db();
        for (id, result, expected) in [
            ("a", MatchResult::XWins, "x_wins"),
            ("b", MatchResult::OWins, "o_wins"),
            ("c", MatchResult::Draw, "draw"),
        ] {
            insert_match_replay(&conn, &replay(id, result)).unwrap();
            let stored: String = conn
                .query_row("SELECT result FROM tournament_match_replays WHERE id = ?1", [id], |r| r.get(0))
                .unwrap();
            assert_eq!(stored, expected);
            assert_eq!(get_match_replay(&conn, id).unwrap().result, result);
        }
    }

    #[test]
    fn moves_json_is_an_array_of_sb_cell_player() {
        let conn = memory_db();
        insert_match_replay(&conn, &replay("m1", MatchResult::Draw)).unwrap();
        let raw: String = conn
            .query_row("SELECT moves_json FROM tournament_match_replays WHERE id = 'm1'", [], |r| r.get(0))
            .unwrap();
        let json: serde_json::Value = serde_json::from_str(&raw).unwrap();
        assert_eq!(json[0], serde_json::json!({ "sb": 4, "cell": 0, "player": "X" }));
        assert_eq!(json[1]["player"], "O");
        assert_eq!(json.as_array().map(Vec::len), Some(3));
    }

    #[test]
    fn missing_replay_is_not_found() {
        let conn = memory_db();
        assert!(matches!(get_match_replay(&conn, "nope"), Err(DbError::NotFound(id)) if id == "nope"));
    }

    #[test]
    fn duplicate_match_id_is_rejected() {
        let conn = memory_db();
        insert_match_replay(&conn, &replay("m1", MatchResult::Draw)).unwrap();
        assert!(matches!(insert_match_replay(&conn, &replay("m1", MatchResult::Draw)), Err(DbError::Sqlite(_))));
    }

    #[test]
    fn corrupt_result_is_reported() {
        let conn = memory_db();
        conn.execute(
            "INSERT INTO tournament_match_replays (id, tournament_id, model_x_id, model_o_id, result, moves_json)
             VALUES ('bad', 't', 'a', 'b', 'forfeit', '[]')",
            [],
        )
        .unwrap();
        assert!(matches!(get_match_replay(&conn, "bad"), Err(DbError::Corrupt(_))));
    }

    #[test]
    fn schema_is_idempotent() {
        let conn = Connection::open_in_memory().unwrap();
        create_schema(&conn).unwrap();
        create_schema(&conn).unwrap();
        assert!(table_exists(&conn));
    }

    #[test]
    fn a_database_without_the_seed_columns_is_upgraded_and_keeps_its_replays() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(SCHEMA_SQL).unwrap();
        conn.execute(
            "INSERT INTO tournament_match_replays (id, tournament_id, model_x_id, model_o_id, result, moves_json)
             VALUES ('old', 't', 'a', 'b', 'x_wins', '[{\"sb\":4,\"cell\":0,\"player\":\"X\"}]')",
            [],
        )
        .unwrap();

        create_schema(&conn).unwrap();
        let old = get_match_replay(&conn, "old").unwrap();
        assert_eq!((old.seed, old.budget_version, old.timed_out), (None, None, false));
        assert_eq!((old.result, old.moves.len()), (MatchResult::XWins, 1));
        insert_match_replay(&conn, &replay("new", MatchResult::Draw)).unwrap();
    }

    #[test]
    fn init_creates_file_and_keeps_data_across_reopen() {
        let dir = tempfile::tempdir().unwrap();
        let data_dir = dir.path().join("nested").join("app-data");

        let conn = init(&data_dir).unwrap();
        assert!(data_dir.join(DB_FILE_NAME).exists());
        conn.execute(
            "INSERT INTO tournament_match_replays (id, tournament_id, model_x_id, model_o_id, result, moves_json)
             VALUES ('m1', 't1', 'a', 'b', 'draw', '[]')",
            [],
        )
        .unwrap();
        drop(conn);

        let reopened = init(&data_dir).unwrap();
        let (result, created_at): (String, String) = reopened
            .query_row(
                "SELECT result, created_at FROM tournament_match_replays WHERE id = 'm1'",
                [],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .unwrap();
        assert_eq!(result, "draw");
        assert!(!created_at.is_empty());
    }
}
