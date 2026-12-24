/// Minimax agent with alpha-beta pruning, backing the `medium` and `hard`
/// built-in difficulty tiers (see openspec/specs/ai-engine/spec.md).
///
/// Alpha-beta pruning is applied unconditionally: it is a pure optimization
/// over plain minimax (it only discards branches that cannot change the
/// result), so the chosen move is identical with or without it. The two
/// tiers differ only in target search depth (medium: 3 plies, hard: 5),
/// which is what actually separates their playing strength.
///
/// Ultimate Tic Tac Toe's branching factor can reach 81 on an early, wide-open
/// board, where an unbounded depth-5 search is intractable. To keep the agent
/// responsive regardless of position, `next_move` uses iterative deepening
/// against the caller's `deadline`: it searches depth 1, then 2, then 3, ...,
/// keeping the best move found at the last *fully completed* depth and
/// stopping once the time budget is spent, rather than a fixed depth that
/// could blow past any reasonable response time on a wide board.
use std::time::{Duration, Instant};

use crate::game::{
    rules::{apply_move, game_result, legal_moves},
    types::{GameState, Move, Player, SubBoardResult},
};

use super::contract::{Agent, AgentError, AgentMeta, Difficulty};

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

const CENTER_CELL: usize = 4;
const WIN_SCORE: i32 = 10_000;

/// Fraction of the caller's soft deadline we're willing to spend. Left as
/// headroom because a just-started deeper iteration can run well past the
/// point the budget is checked between iterations.
const BUDGET_FRACTION: f32 = 0.8;

// ─── Agent ───────────────────────────────────────────────────────────────────

pub struct MinimaxAgent {
    meta: AgentMeta,
    max_depth: u32,
}

impl MinimaxAgent {
    pub fn medium() -> Self {
        Self {
            meta: AgentMeta {
                id: "builtin.minimax.medium".into(),
                name: "Tactician".into(),
                version: env!("CARGO_PKG_VERSION").into(),
                author: "Tricki Core".into(),
                difficulty: Difficulty::Medium,
                description: "Minimax search, 3 moves ahead. Always takes a free win and blocks your immediate threats.".into(),
            },
            max_depth: 3,
        }
    }

    pub fn hard() -> Self {
        Self {
            meta: AgentMeta {
                id: "builtin.minimax.hard".into(),
                name: "Strategist".into(),
                version: env!("CARGO_PKG_VERSION").into(),
                author: "Tricki Core".into(),
                difficulty: Difficulty::Hard,
                description: "Minimax with alpha-beta pruning, 5 moves ahead. Sees short combinations most players miss.".into(),
            },
            max_depth: 5,
        }
    }
}

impl Agent for MinimaxAgent {
    fn meta(&self) -> &AgentMeta {
        &self.meta
    }

    fn next_move(&mut self, state: &GameState, deadline: Duration) -> Result<Move, AgentError> {
        let moves = legal_moves(state);
        if moves.is_empty() {
            return Err(AgentError::NoLegalMoves);
        }
        if moves.len() == 1 {
            return Ok(moves[0]);
        }

        let me = state.turn;
        let start = Instant::now();
        let budget = deadline.mul_f32(BUDGET_FRACTION);

        let mut best_move = moves[0];
        let mut ordered = moves;

        for depth in 1..=self.max_depth {
            if start.elapsed() > budget {
                break;
            }

            let mut alpha = i32::MIN;
            let beta = i32::MAX;
            let mut depth_best_move = ordered[0];
            let mut depth_best_score = i32::MIN;
            let mut scored: Vec<(Move, i32)> = Vec::with_capacity(ordered.len());
            let mut completed = true;

            for &mv in &ordered {
                if start.elapsed() > budget {
                    completed = false;
                    break;
                }

                let next = apply_move(state, mv);
                let score = minimax(&next, depth - 1, me, alpha, beta, start, budget);
                scored.push((mv, score));
                if score > depth_best_score {
                    depth_best_score = score;
                    depth_best_move = mv;
                }
                alpha = alpha.max(depth_best_score);
            }

            if !completed {
                break;
            }

            best_move = depth_best_move;
            // Best-first ordering for the next, deeper iteration — makes
            // alpha-beta pruning far more effective as depth grows.
            scored.sort_by_key(|&(_, score)| std::cmp::Reverse(score));
            ordered = scored.into_iter().map(|(mv, _)| mv).collect();
        }

        Ok(best_move)
    }
}

// ─── Search ──────────────────────────────────────────────────────────────────

/// Alpha-beta minimax. `me` is the player the returned score is computed for
/// (positive = good for `me`); `state.turn` alternates as the tree descends.
/// Bails out to a static heuristic once `budget` is exceeded, same as hitting
/// `depth == 0`, so a mid-search timeout degrades gracefully instead of
/// corrupting the result.
fn minimax(
    state: &GameState,
    depth: u32,
    me: Player,
    mut alpha: i32,
    mut beta: i32,
    start: Instant,
    budget: Duration,
) -> i32 {
    if let Some(result) = game_result(state) {
        return terminal_score(result, me);
    }
    if depth == 0 || start.elapsed() > budget {
        return heuristic(state, me);
    }

    let moves = legal_moves(state);
    let maximizing = state.turn == me;

    if maximizing {
        let mut best = i32::MIN;
        for mv in moves {
            let next = apply_move(state, mv);
            let score = minimax(&next, depth - 1, me, alpha, beta, start, budget);
            best = best.max(score);
            alpha = alpha.max(best);
            if alpha >= beta {
                break;
            }
        }
        best
    } else {
        let mut best = i32::MAX;
        for mv in moves {
            let next = apply_move(state, mv);
            let score = minimax(&next, depth - 1, me, alpha, beta, start, budget);
            best = best.min(score);
            beta = beta.min(best);
            if alpha >= beta {
                break;
            }
        }
        best
    }
}

/// Exact value of `state` searched `plies` more plies from `me`'s side, with
/// no time limit. Test reference for the custom-model parity tests
/// (`custom_model.rs`); the agent itself is unchanged.
#[cfg(test)]
pub(crate) fn reference_value(state: &GameState, plies: u32, me: Player) -> i32 {
    minimax(state, plies, me, i32::MIN, i32::MAX, Instant::now(), Duration::MAX)
}

fn terminal_score(result: SubBoardResult, me: Player) -> i32 {
    match result {
        SubBoardResult::X if me == Player::X => WIN_SCORE,
        SubBoardResult::O if me == Player::O => WIN_SCORE,
        SubBoardResult::Draw => 0,
        _ => -WIN_SCORE,
    }
}

/// Tactical heuristic for a non-terminal state, from `me`'s perspective: see
/// the ai-engine spec's "Tactical Evaluation Scoring" scenario — +100/-100 per
/// sub-board already won, and, for each sub-board still in play, +10/-10 per
/// open two-in-a-row line plus +5/-5 for owning its center cell.
fn heuristic(state: &GameState, me: Player) -> i32 {
    let opp = me.opponent();
    let mut score = 0;

    for sb in &state.sb {
        match sb.winner {
            Some(SubBoardResult::X) => score += if me == Player::X { 100 } else { -100 },
            Some(SubBoardResult::O) => score += if me == Player::O { 100 } else { -100 },
            Some(SubBoardResult::Draw) => {}
            None => score += local_score(&sb.cells, me, opp),
        }
    }

    score
}

fn local_score(cells: &[Option<Player>], me: Player, opp: Player) -> i32 {
    let mut score = 0;

    for &[a, b, c] in &WIN_LINES {
        let line = [cells[a], cells[b], cells[c]];
        let mine = line.iter().filter(|&&p| p == Some(me)).count();
        let theirs = line.iter().filter(|&&p| p == Some(opp)).count();
        let empty = line.iter().filter(|&&p| p.is_none()).count();

        if theirs == 0 && mine == 2 && empty == 1 {
            score += 10;
        } else if mine == 0 && theirs == 2 && empty == 1 {
            score -= 10;
        }
    }

    match cells[CENTER_CELL] {
        Some(p) if p == me => score += 5,
        Some(p) if p == opp => score -= 5,
        _ => {}
    }

    score
}

// ─── Tests ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::game::types::SubBoardState;

    fn empty_state() -> GameState {
        GameState {
            sb: (0..9)
                .map(|_| SubBoardState {
                    cells: vec![None; 9],
                    winner: None,
                    win_line: None,
                })
                .collect(),
            turn: Player::X,
            active_sb: None,
            last_move: None,
            history: vec![],
        }
    }

    #[test]
    fn medium_returns_a_legal_move_from_start() {
        let mut agent = MinimaxAgent::medium();
        let state = empty_state();
        let mv = agent.next_move(&state, Duration::from_secs(2)).unwrap();
        assert!(mv.sb < 9 && mv.cell < 9);
    }

    #[test]
    fn hard_returns_a_legal_move_from_start() {
        let mut agent = MinimaxAgent::hard();
        let state = empty_state();
        let mv = agent.next_move(&state, Duration::from_secs(2)).unwrap();
        assert!(mv.sb < 9 && mv.cell < 9);
    }

    #[test]
    fn medium_plays_in_active_sub_board() {
        let mut state = empty_state();
        state.sb[0].cells[0] = Some(Player::X);
        state.sb[0].cells[1] = Some(Player::X);
        state.active_sb = Some(0);

        let mut agent = MinimaxAgent::medium();
        let mv = agent.next_move(&state, Duration::from_secs(2)).unwrap();

        assert_eq!(mv.sb, 0);
        assert!(state.sb[0].cells[mv.cell].is_none());
    }

    #[test]
    fn medium_takes_an_immediate_game_winning_move() {
        // X completes sub-board 0 (line 0,1,2) by playing cell 2; sub-boards 1
        // and 2 are already X's, so winning sub-board 0 also completes the
        // top meta row — an immediate whole-game win.
        let mut state = empty_state();
        state.sb[0].cells[0] = Some(Player::X);
        state.sb[0].cells[1] = Some(Player::X);
        state.sb[1].winner = Some(SubBoardResult::X);
        state.sb[2].winner = Some(SubBoardResult::X);
        state.active_sb = Some(0);
        state.turn = Player::X;

        let mut agent = MinimaxAgent::medium();
        let mv = agent.next_move(&state, Duration::from_secs(2)).unwrap();

        assert_eq!((mv.sb, mv.cell), (0, 2));
    }

    #[test]
    fn medium_avoids_a_move_that_hands_the_opponent_an_immediate_win() {
        // O has two-in-a-row in sub-board 3 (cells 0,1) with cell 2 open, and
        // already owns sub-boards 4 and 5 — so an O win in sub-board 3 also
        // completes meta row 3-4-5, an immediate whole-game win for O.
        // X has free choice; any move whose *cell index* is 3 hands O a turn
        // in sub-board 3, where O's winning reply is unavoidable. Any other
        // cell index is safe. Only 2-ply lookahead can tell the two apart.
        let mut state = empty_state();
        state.sb[3].cells[0] = Some(Player::O);
        state.sb[3].cells[1] = Some(Player::O);
        state.sb[4].winner = Some(SubBoardResult::O);
        state.sb[5].winner = Some(SubBoardResult::O);
        state.turn = Player::X;
        state.active_sb = None;

        let mut agent = MinimaxAgent::medium();
        let mv = agent.next_move(&state, Duration::from_secs(2)).unwrap();

        assert_ne!(mv.cell, 3, "must not route the opponent into their winning sub-board");
    }

    #[test]
    fn hard_avoids_a_move_that_hands_the_opponent_an_immediate_win() {
        let mut state = empty_state();
        state.sb[3].cells[0] = Some(Player::O);
        state.sb[3].cells[1] = Some(Player::O);
        state.sb[4].winner = Some(SubBoardResult::O);
        state.sb[5].winner = Some(SubBoardResult::O);
        state.turn = Player::X;
        state.active_sb = None;

        let mut agent = MinimaxAgent::hard();
        let mv = agent.next_move(&state, Duration::from_secs(2)).unwrap();

        assert_ne!(mv.cell, 3, "must not route the opponent into their winning sub-board");
    }

    #[test]
    fn hard_stays_within_deadline_on_the_opening_move() {
        // Worst case for branching factor: the very first move, 81 legal
        // options, free choice. Regression guard for the iterative-deepening
        // time budget — this must never hang regardless of search depth.
        let state = empty_state();
        let deadline = Duration::from_millis(2000);
        let start = Instant::now();

        let mut agent = MinimaxAgent::hard();
        let mv = agent.next_move(&state, deadline).unwrap();

        let elapsed = start.elapsed();
        assert!(mv.sb < 9 && mv.cell < 9);
        assert!(
            elapsed < deadline + Duration::from_millis(500),
            "took {elapsed:?}, expected close to the {deadline:?} deadline"
        );
    }

    #[test]
    fn respects_tight_deadline_without_panicking() {
        let mut agent = MinimaxAgent::hard();
        let state = empty_state();
        // A near-zero deadline should still return a legal fallback move
        // instead of hanging or erroring.
        let mv = agent.next_move(&state, Duration::from_millis(1)).unwrap();
        assert!(mv.sb < 9 && mv.cell < 9);
    }

    #[derive(serde::Deserialize)]
    struct Vectors {
        cases: Vec<VectorCase>,
    }

    #[derive(serde::Deserialize)]
    struct VectorCase {
        played: Vec<[usize; 2]>,
        medium: [usize; 2],
        hard: [usize; 2],
    }

    /// Also run by apps/mobile (services/ai), whose bots must play like these.
    #[test]
    fn plays_the_vectors_shared_with_mobile() {
        const RAW: &str = include_str!("../../../../../test-vectors/ai-moves.json");
        let vectors: Vectors = serde_json::from_str(RAW).expect("valid ai-moves.json");
        let no_limit = Duration::from_secs(3600);

        for case in vectors.cases {
            let state = case
                .played
                .iter()
                .fold(empty_state(), |s, &[sb, cell]| apply_move(&s, Move { sb, cell }));
            let medium = MinimaxAgent::medium().next_move(&state, no_limit).unwrap();
            let hard = MinimaxAgent::hard().next_move(&state, no_limit).unwrap();
            assert_eq!([medium.sb, medium.cell], case.medium, "medium after {:?}", case.played);
            assert_eq!([hard.sb, hard.cell], case.hard, "hard after {:?}", case.played);
        }
    }
}
