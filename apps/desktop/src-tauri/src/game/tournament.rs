//! Local round-robin tournament orchestrator (openspec changes
//! `ai-engineer-mvp`, design Decisions 4 and 5, and
//! `tournament-series-and-host-console`, design Decision 1).
//!
//! Every unordered pair of models plays a series of `games_per_pairing` games
//! (10..=100, default 10). Within a series X alternates game by game, starting
//! with the model listed first, so a tournament plays
//! `games_per_pairing * n * (n - 1) / 2` matches. Matches run headless, with no
//! artificial response delay, on a bounded number of
//! `tokio::task::spawn_blocking` workers pulling from a shared schedule.
//!
//! Events, emitted through a `TournamentHost`:
//! - `tournament-progress`: a match started / ended, with `completed`/`total`
//!   match counters. `ended` is emitted after the replay is persisted, so the
//!   match is already loadable with `get_match_replay`, and carries the time of
//!   every move (`moveTimingsMs`).
//! - `tournament-move`: the latest board of a running match, for the viewer.
//!   Workers only publish into `LatestFrames` and never wait; a single emitter
//!   thread sends the frames at least `MIN_MOVE_GAP` (16 ms) apart. Boards that
//!   are replaced before their turn are skipped, so consumers must not expect
//!   one event per move. Events of different matches interleave; each carries
//!   its `matchId`.
//!
//! The aggregate result is the return value of `run_local_tournament` (there
//! is no separate "finished" event). Cancellation is not supported.
//!
//! A failed replay write aborts the tournament (the error is returned), since
//! a database failure would silently lose every following replay.

use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Condvar, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, Instant};

use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, Runtime, State};
use thiserror::Error;
use uuid::Uuid;

use crate::agents::contract::Agent;
use crate::agents::custom_model::{parse_ir, CustomModelAgent, CustomModelError, MOVE_TIMEOUT};
use crate::agents::ir::{IrError, IrModel, SignedBy};
use crate::db::{self, DbError, MatchReplay, MatchResult, ReplayMove};

use super::rules::{apply_move, game_result};
use super::types::{GameState, Move, Player, SubBoardResult};

pub const MIN_MODELS: usize = 2;
pub const MAX_MODELS: usize = 20;
/// Bounds and default of the series length (mirrored as `SERIES_LIMITS`).
pub const MIN_GAMES_PER_PAIRING: usize = 10;
pub const MAX_GAMES_PER_PAIRING: usize = 100;
pub const DEFAULT_GAMES_PER_PAIRING: usize = 10;
/// One 60 fps animation frame; minimum spacing of `tournament-move` events.
pub const MIN_MOVE_GAP: Duration = Duration::from_millis(16);
/// Upper bound on concurrent match threads, so the OS stays responsive.
const MAX_WORKERS: usize = 4;

pub const EVENT_PROGRESS: &str = "tournament-progress";
pub const EVENT_MOVE: &str = "tournament-move";

// ─── Wire types (mirrored in packages/types/src/tournament.ts) ────────────────

/// A tournament participant as sent by the frontend.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TournamentModelInput {
    /// Caller-chosen, unique within the tournament; echoed in events/results.
    pub id: String,
    pub ir_json: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum MatchStatus {
    Started,
    Ended,
}

/// Time each move of a match took, in order, by side.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
pub struct MoveTimings {
    pub x: Vec<u64>,
    pub o: Vec<u64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TournamentProgress {
    pub tournament_id: String,
    pub match_id: String,
    pub status: MatchStatus,
    pub model_x_id: String,
    pub model_o_id: String,
    /// 0-based index of this game within its series.
    pub game_index: usize,
    /// `None` while the match is running.
    pub result: Option<MatchResult>,
    /// `None` while the match is running.
    pub move_timings_ms: Option<MoveTimings>,
    /// Matches finished so far (including this one when `status` is `ended`).
    pub completed: usize,
    pub total: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TournamentMove {
    pub tournament_id: String,
    pub match_id: String,
    /// 0-based index of this game within its series.
    pub game_index: usize,
    /// 1-based index of this move within the match.
    pub move_number: usize,
    pub player: Player,
    #[serde(rename = "move")]
    pub mv: Move,
    /// Full board after the move.
    pub board: GameState,
    /// Time the moving agent took to choose this move.
    pub elapsed_ms: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelStanding {
    pub model_id: String,
    pub name: String,
    /// Authorship carried by the model (`null` for unsigned test models).
    pub signed_by: Option<SignedBy>,
    pub wins: usize,
    pub losses: usize,
    pub draws: usize,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchSummary {
    pub match_id: String,
    pub model_x_id: String,
    pub model_o_id: String,
    pub game_index: usize,
    pub result: MatchResult,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TournamentSummary {
    pub tournament_id: String,
    pub games_per_pairing: usize,
    pub total_matches: usize,
    /// In the order the models were given.
    pub standings: Vec<ModelStanding>,
    /// In schedule order.
    pub matches: Vec<MatchSummary>,
}

// ─── Errors ───────────────────────────────────────────────────────────────────

#[derive(Debug, Error)]
pub enum TournamentError {
    #[error("a tournament needs between {MIN_MODELS} and {MAX_MODELS} models, got {0}")]
    ModelCount(usize),
    #[error("games per pairing must be between {MIN_GAMES_PER_PAIRING} and {MAX_GAMES_PER_PAIRING}, got {0}")]
    GamesPerPairing(usize),
    #[error("model id must not be empty")]
    EmptyModelId,
    #[error("duplicate model id: {0}")]
    DuplicateModelId(String),
    #[error("model {id} is invalid: {source}")]
    InvalidModel { id: String, source: CustomModelError },
    #[error("could not start model: {0}")]
    Model(#[from] IrError),
    #[error(transparent)]
    Db(#[from] DbError),
    #[error("a match worker panicked")]
    WorkerPanicked,
}

// ─── Throttle ─────────────────────────────────────────────────────────────────

/// Time source, injectable so the throttle can be tested without real waiting.
pub trait Clock {
    /// Monotonic time since an arbitrary fixed origin.
    fn now(&self) -> Duration;
    fn sleep(&self, duration: Duration);
}

pub struct SystemClock {
    origin: Instant,
}

impl SystemClock {
    pub fn new() -> Self {
        Self { origin: Instant::now() }
    }
}

impl Clock for SystemClock {
    fn now(&self) -> Duration {
        self.origin.elapsed()
    }

    fn sleep(&self, duration: Duration) {
        std::thread::sleep(duration);
    }
}

/// Enforces a minimum gap between consecutive events.
pub struct Throttle<C: Clock> {
    clock: C,
    min_gap: Duration,
    last: Option<Duration>,
}

impl<C: Clock> Throttle<C> {
    pub fn new(clock: C, min_gap: Duration) -> Self {
        Self { clock, min_gap, last: None }
    }

    /// Blocks until at least `min_gap` has passed since the previous call
    /// returned. The first call returns immediately.
    pub fn wait(&mut self) {
        if let Some(last) = self.last {
            let elapsed = self.clock.now().saturating_sub(last);
            if elapsed < self.min_gap {
                self.clock.sleep(self.min_gap - elapsed);
            }
        }
        self.last = Some(self.clock.now());
    }

    /// Restarts the gap from now. Called once the throttled event has been
    /// fully emitted, so the gap separates the end of one emission from the
    /// start of the next — slow emissions cannot bunch the deliveries.
    pub fn mark(&mut self) {
        self.last = Some(self.clock.now());
    }
}

// ─── Latest frames ────────────────────────────────────────────────────────────

/// Boards waiting to be shown: at most one per running match, the newest.
#[derive(Default)]
struct LatestFrames {
    state: Mutex<FrameState>,
    changed: Condvar,
}

#[derive(Default)]
struct FrameState {
    /// In order of arrival, so every match gets its turn.
    pending: Vec<TournamentMove>,
    closed: bool,
}

impl LatestFrames {
    fn lock(&self) -> MutexGuard<'_, FrameState> {
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Replaces the pending board of the match. Never waits for an emission.
    fn publish(&self, frame: TournamentMove) {
        let mut state = self.lock();
        match state.pending.iter_mut().find(|f| f.match_id == frame.match_id) {
            Some(slot) => *slot = frame,
            None => state.pending.push(frame),
        }
        drop(state);
        self.changed.notify_one();
    }

    /// Forgets the pending board of a finished match.
    fn discard(&self, match_id: &str) {
        self.lock().pending.retain(|f| f.match_id != match_id);
    }

    fn close(&self) {
        self.lock().closed = true;
        self.changed.notify_one();
    }

    /// Emits pending boards through `throttle` until closed.
    fn emit_until_closed<C: Clock>(&self, mut throttle: Throttle<C>, emit: impl Fn(&TournamentMove)) {
        loop {
            let state = self
                .changed
                .wait_while(self.lock(), |s| s.pending.is_empty() && !s.closed)
                .unwrap_or_else(PoisonError::into_inner);
            let closed = state.closed;
            drop(state);
            if closed {
                return;
            }

            // Wait first and pick the board afterwards, so it is the newest one.
            throttle.wait();
            let frame = {
                let mut state = self.lock();
                (!state.closed && !state.pending.is_empty()).then(|| state.pending.remove(0))
            };
            if let Some(frame) = frame {
                emit(&frame);
                throttle.mark();
            }
        }
    }
}

/// Closes the frames when the workers are done, also if one of them panics.
struct CloseOnDrop<'a>(&'a LatestFrames);

impl Drop for CloseOnDrop<'_> {
    fn drop(&mut self) {
        self.0.close();
    }
}

// ─── Host (event sink + persistence) ──────────────────────────────────────────

/// Everything the orchestrator needs from the outside world; implemented on
/// Tauri in production and by an in-memory fake in tests.
pub trait TournamentHost: Send + Sync {
    fn emit_progress(&self, event: &TournamentProgress);
    fn emit_move(&self, event: &TournamentMove);
    fn save_replay(&self, replay: &MatchReplay) -> Result<(), DbError>;
}

/// Generic over `R: Runtime` (rather than the `Wry`-defaulted bare
/// `AppHandle`) so it — and `run_local_tournament` below — can be driven
/// against `tauri::test::MockRuntime` in `ipc_tests`, not just the real
/// `Wry` runtime. Production monomorphizes this to `Wry` the same as before.
struct TauriHost<R: Runtime> {
    app: AppHandle<R>,
}

impl<R: Runtime> TournamentHost for TauriHost<R> {
    // A failed emit only means the window is gone; the tournament still finishes.
    fn emit_progress(&self, event: &TournamentProgress) {
        let _ = self.app.emit(EVENT_PROGRESS, event);
    }

    fn emit_move(&self, event: &TournamentMove) {
        let _ = self.app.emit(EVENT_MOVE, event);
    }

    fn save_replay(&self, replay: &MatchReplay) -> Result<(), DbError> {
        let db = self.app.try_state::<Mutex<Connection>>().ok_or(DbError::Unavailable)?;
        let conn = db.lock().unwrap_or_else(PoisonError::into_inner);
        db::insert_match_replay(&conn, replay)
    }
}

// ─── Loading and scheduling ───────────────────────────────────────────────────

#[derive(Debug, Clone)]
pub struct ModelEntry {
    id: String,
    ir: IrModel,
}

/// Validates the participant list and parses every model's IR.
pub fn load_models(inputs: Vec<TournamentModelInput>) -> Result<Vec<ModelEntry>, TournamentError> {
    if !(MIN_MODELS..=MAX_MODELS).contains(&inputs.len()) {
        return Err(TournamentError::ModelCount(inputs.len()));
    }

    let mut models: Vec<ModelEntry> = Vec::with_capacity(inputs.len());
    for input in inputs {
        if input.id.is_empty() {
            return Err(TournamentError::EmptyModelId);
        }
        if models.iter().any(|m| m.id == input.id) {
            return Err(TournamentError::DuplicateModelId(input.id));
        }
        let ir = parse_ir(&input.ir_json)
            .map_err(|source| TournamentError::InvalidModel { id: input.id.clone(), source })?;
        models.push(ModelEntry { id: input.id, ir });
    }
    Ok(models)
}

/// One scheduled game: model indices of X and O, and its index in the series.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ScheduledGame {
    pub x: usize,
    pub o: usize,
    pub game_index: usize,
}

/// Every unordered pair `(a, b)` with `a` listed first plays
/// `games_per_pairing` games, adjacent in the schedule: `a` is X at even game
/// indices, `b` at odd ones.
fn series_schedule(model_count: usize, games_per_pairing: usize) -> Vec<ScheduledGame> {
    let pairs = model_count * model_count.saturating_sub(1) / 2;
    let mut schedule = Vec::with_capacity(pairs * games_per_pairing);
    for a in 0..model_count {
        for b in (a + 1)..model_count {
            for game_index in 0..games_per_pairing {
                let (x, o) = if game_index % 2 == 0 { (a, b) } else { (b, a) };
                schedule.push(ScheduledGame { x, o, game_index });
            }
        }
    }
    schedule
}

/// The series length to play: `None` means the default; out-of-range values are rejected.
pub fn resolve_games_per_pairing(requested: Option<usize>) -> Result<usize, TournamentError> {
    let n = requested.unwrap_or(DEFAULT_GAMES_PER_PAIRING);
    if (MIN_GAMES_PER_PAIRING..=MAX_GAMES_PER_PAIRING).contains(&n) {
        Ok(n)
    } else {
        Err(TournamentError::GamesPerPairing(n))
    }
}

// ─── Orchestration ────────────────────────────────────────────────────────────

pub struct TournamentConfig {
    pub min_move_gap: Duration,
    pub workers: usize,
}

impl Default for TournamentConfig {
    fn default() -> Self {
        let cpus = std::thread::available_parallelism().map_or(1, |n| n.get());
        Self {
            min_move_gap: MIN_MOVE_GAP,
            // Leave a core free for the UI and the OS.
            workers: cpus.saturating_sub(1).clamp(1, MAX_WORKERS),
        }
    }
}

struct MatchOutcome {
    index: usize,
    match_id: String,
    result: MatchResult,
}

struct Shared {
    host: Arc<dyn TournamentHost>,
    tournament_id: String,
    models: Vec<ModelEntry>,
    schedule: Vec<ScheduledGame>,
    next_match: AtomicUsize,
    completed: AtomicUsize,
    aborted: AtomicBool,
    frames: LatestFrames,
}

impl Shared {
    fn progress(
        &self,
        match_id: &str,
        game: ScheduledGame,
        ended: Option<(MatchResult, MoveTimings)>,
        completed: usize,
    ) -> TournamentProgress {
        let status = if ended.is_some() { MatchStatus::Ended } else { MatchStatus::Started };
        let (result, move_timings_ms) = ended.unzip();
        TournamentProgress {
            tournament_id: self.tournament_id.clone(),
            match_id: match_id.to_string(),
            status,
            model_x_id: self.models[game.x].id.clone(),
            model_o_id: self.models[game.o].id.clone(),
            game_index: game.game_index,
            result,
            move_timings_ms,
            completed,
            total: self.schedule.len(),
        }
    }
}

/// Runs the whole round-robin of series and returns the aggregate. Matches
/// execute on at most `config.workers` blocking threads. An out-of-range
/// `games_per_pairing` is rejected before any match starts.
pub async fn run_tournament(
    host: Arc<dyn TournamentHost>,
    models: Vec<ModelEntry>,
    games_per_pairing: usize,
    config: TournamentConfig,
) -> Result<TournamentSummary, TournamentError> {
    if !(MIN_GAMES_PER_PAIRING..=MAX_GAMES_PER_PAIRING).contains(&games_per_pairing) {
        return Err(TournamentError::GamesPerPairing(games_per_pairing));
    }
    let schedule = series_schedule(models.len(), games_per_pairing);
    let workers = config.workers.clamp(1, schedule.len().max(1));
    let shared = Arc::new(Shared {
        host,
        tournament_id: Uuid::new_v4().to_string(),
        models,
        schedule,
        next_match: AtomicUsize::new(0),
        completed: AtomicUsize::new(0),
        aborted: AtomicBool::new(false),
        frames: LatestFrames::default(),
    });

    let emitter = {
        let shared = Arc::clone(&shared);
        let throttle = Throttle::new(SystemClock::new(), config.min_move_gap);
        tokio::task::spawn_blocking(move || {
            shared.frames.emit_until_closed(throttle, |frame| shared.host.emit_move(frame));
        })
    };
    let close_frames = CloseOnDrop(&shared.frames);

    let handles: Vec<_> = (0..workers)
        .map(|_| {
            let shared = Arc::clone(&shared);
            tokio::task::spawn_blocking(move || worker_loop(&shared))
        })
        .collect();

    let mut outcomes = Vec::with_capacity(shared.schedule.len());
    let mut failure = None;
    for handle in handles {
        match handle.await {
            Ok(Ok(mut worker_outcomes)) => outcomes.append(&mut worker_outcomes),
            Ok(Err(e)) => {
                failure.get_or_insert(e);
            }
            Err(_) => {
                failure.get_or_insert(TournamentError::WorkerPanicked);
            }
        }
    }
    // No event may arrive after the command has resolved.
    drop(close_frames);
    if emitter.await.is_err() {
        failure.get_or_insert(TournamentError::WorkerPanicked);
    }
    if let Some(e) = failure {
        return Err(e);
    }

    outcomes.sort_by_key(|o| o.index);
    Ok(summarize(&shared, games_per_pairing, &outcomes))
}

fn worker_loop(shared: &Shared) -> Result<Vec<MatchOutcome>, TournamentError> {
    let mut outcomes = Vec::new();
    while !shared.aborted.load(Ordering::Relaxed) {
        let index = shared.next_match.fetch_add(1, Ordering::Relaxed);
        let Some(&game) = shared.schedule.get(index) else { break };
        match play_and_record(shared, index, game) {
            Ok(outcome) => outcomes.push(outcome),
            Err(e) => {
                shared.aborted.store(true, Ordering::Relaxed);
                return Err(e);
            }
        }
    }
    Ok(outcomes)
}

fn play_and_record(shared: &Shared, index: usize, game: ScheduledGame) -> Result<MatchOutcome, TournamentError> {
    let (x, o) = (&shared.models[game.x], &shared.models[game.o]);
    let match_id = Uuid::new_v4().to_string();

    let so_far = shared.completed.load(Ordering::Relaxed);
    shared
        .host
        .emit_progress(&shared.progress(&match_id, game, None, so_far));

    let (result, moves, timings) = play_match(shared, &match_id, game.game_index, x, o)?;

    shared.frames.discard(&match_id);

    shared.host.save_replay(&MatchReplay {
        id: match_id.clone(),
        tournament_id: shared.tournament_id.clone(),
        model_x_id: x.id.clone(),
        model_o_id: o.id.clone(),
        result,
        moves,
    })?;

    let completed = shared.completed.fetch_add(1, Ordering::Relaxed) + 1;
    shared
        .host
        .emit_progress(&shared.progress(&match_id, game, Some((result, timings)), completed));

    Ok(MatchOutcome { index, match_id, result })
}

/// Plays one game to completion, publishing the board after every move.
fn play_match(
    shared: &Shared,
    match_id: &str,
    game_index: usize,
    x: &ModelEntry,
    o: &ModelEntry,
) -> Result<(MatchResult, Vec<ReplayMove>, MoveTimings), TournamentError> {
    let mut agent_x = CustomModelAgent::new(x.ir.clone())?;
    let mut agent_o = CustomModelAgent::new(o.ir.clone())?;
    let mut state = GameState::initial();
    let mut moves = Vec::new();
    let mut timings = MoveTimings::default();

    while game_result(&state).is_none() {
        let player = state.turn;
        let agent = match player {
            Player::X => &mut agent_x,
            Player::O => &mut agent_o,
        };
        // Only fails with `NoLegalMoves`, impossible in an undecided game;
        // stop instead of looping if it ever happens.
        let thinking = Instant::now();
        let Ok(mv) = agent.next_move(&state, MOVE_TIMEOUT) else { break };
        let elapsed_ms = u64::try_from(thinking.elapsed().as_millis()).unwrap_or(u64::MAX);

        match player {
            Player::X => timings.x.push(elapsed_ms),
            Player::O => timings.o.push(elapsed_ms),
        }

        state = apply_move(&state, mv);
        moves.push(ReplayMove { sb: mv.sb, cell: mv.cell, player });
        shared.frames.publish(TournamentMove {
            tournament_id: shared.tournament_id.clone(),
            match_id: match_id.to_string(),
            game_index,
            move_number: moves.len(),
            player,
            mv,
            board: state.clone(),
            elapsed_ms,
        });
    }

    agent_x.on_game_end();
    agent_o.on_game_end();
    Ok((result_of(game_result(&state)), moves, timings))
}

fn result_of(result: Option<SubBoardResult>) -> MatchResult {
    match result {
        Some(SubBoardResult::X) => MatchResult::XWins,
        Some(SubBoardResult::O) => MatchResult::OWins,
        Some(SubBoardResult::Draw) | None => MatchResult::Draw,
    }
}

fn summarize(shared: &Shared, games_per_pairing: usize, outcomes: &[MatchOutcome]) -> TournamentSummary {
    let mut standings: Vec<ModelStanding> = shared
        .models
        .iter()
        .map(|m| ModelStanding {
            model_id: m.id.clone(),
            name: m.ir.name.clone(),
            signed_by: m.ir.signed_by.clone(),
            wins: 0,
            losses: 0,
            draws: 0,
        })
        .collect();
    let mut matches = Vec::with_capacity(outcomes.len());

    for outcome in outcomes {
        let ScheduledGame { x: x_idx, o: o_idx, game_index } = shared.schedule[outcome.index];
        match outcome.result {
            MatchResult::XWins => {
                standings[x_idx].wins += 1;
                standings[o_idx].losses += 1;
            }
            MatchResult::OWins => {
                standings[o_idx].wins += 1;
                standings[x_idx].losses += 1;
            }
            MatchResult::Draw => {
                standings[x_idx].draws += 1;
                standings[o_idx].draws += 1;
            }
        }
        matches.push(MatchSummary {
            match_id: outcome.match_id.clone(),
            model_x_id: shared.models[x_idx].id.clone(),
            model_o_id: shared.models[o_idx].id.clone(),
            game_index,
            result: outcome.result,
        });
    }

    TournamentSummary {
        tournament_id: shared.tournament_id.clone(),
        games_per_pairing,
        total_matches: shared.schedule.len(),
        standings,
        matches,
    }
}

// ─── IPC commands ─────────────────────────────────────────────────────────────

/// Runs a full local round-robin of series (2 to 20 models, 10 to 100 games
/// per pairing, 10 when omitted). Emits `tournament-progress` /
/// `tournament-move` while running and resolves with the aggregate once every
/// match is played and persisted.
///
/// Note: Tauri exposes `games_per_pairing` to JS as `gamesPerPairing`.
#[tauri::command]
pub async fn run_local_tournament<R: Runtime>(
    app: AppHandle<R>,
    models: Vec<TournamentModelInput>,
    games_per_pairing: Option<usize>,
) -> Result<TournamentSummary, String> {
    let games_per_pairing = resolve_games_per_pairing(games_per_pairing).map_err(|e| e.to_string())?;
    let models = load_models(models).map_err(|e| e.to_string())?;
    run_tournament(Arc::new(TauriHost { app }), models, games_per_pairing, TournamentConfig::default())
        .await
        .map_err(|e| e.to_string())
}

/// Returns the recorded match with its ordered move log; errors if unknown.
///
/// Note: Tauri exposes the argument to JS as `matchId`.
#[tauri::command]
pub fn get_match_replay(
    match_id: String,
    db: State<'_, Mutex<Connection>>,
) -> Result<MatchReplay, String> {
    let conn = db.lock().unwrap_or_else(PoisonError::into_inner);
    db::get_match_replay(&conn, &match_id).map_err(|e| e.to_string())
}

// ─── Tests ────────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use std::cell::Cell;

    use super::*;
    use crate::db::init_in_memory;
    use crate::game::rules::legal_moves;

    // ── Throttle ──

    struct FakeClock {
        now: Cell<Duration>,
        slept: Cell<Duration>,
    }

    impl FakeClock {
        fn new() -> Self {
            Self { now: Cell::new(Duration::ZERO), slept: Cell::new(Duration::ZERO) }
        }

        fn advance(&self, d: Duration) {
            self.now.set(self.now.get() + d);
        }
    }

    impl Clock for &FakeClock {
        fn now(&self) -> Duration {
            self.now.get()
        }

        fn sleep(&self, d: Duration) {
            self.slept.set(self.slept.get() + d);
            self.advance(d);
        }
    }

    const GAP: Duration = Duration::from_millis(16);

    #[test]
    fn first_call_does_not_wait() {
        let clock = FakeClock::new();
        Throttle::new(&clock, GAP).wait();
        assert_eq!(clock.slept.get(), Duration::ZERO);
    }

    #[test]
    fn back_to_back_calls_are_spaced_by_the_gap() {
        let clock = FakeClock::new();
        let mut throttle = Throttle::new(&clock, GAP);
        let mut stamps = vec![];
        for _ in 0..5 {
            throttle.wait();
            stamps.push(clock.now.get());
        }
        for pair in stamps.windows(2) {
            assert_eq!(pair[1] - pair[0], GAP);
        }
    }

    #[test]
    fn only_the_remaining_gap_is_slept() {
        let clock = FakeClock::new();
        let mut throttle = Throttle::new(&clock, GAP);
        throttle.wait();
        clock.advance(Duration::from_millis(10));
        throttle.wait();
        assert_eq!(clock.slept.get(), Duration::from_millis(6));
    }

    #[test]
    fn no_sleep_when_the_gap_already_elapsed() {
        let clock = FakeClock::new();
        let mut throttle = Throttle::new(&clock, GAP);
        throttle.wait();
        clock.advance(Duration::from_millis(50));
        throttle.wait();
        assert_eq!(clock.slept.get(), Duration::ZERO);
    }

    #[test]
    fn mark_restarts_the_gap_after_a_slow_emission() {
        let clock = FakeClock::new();
        let mut throttle = Throttle::new(&clock, GAP);
        throttle.wait();
        clock.advance(Duration::from_millis(5)); // the emission itself took 5 ms
        throttle.mark();
        throttle.wait();
        assert_eq!(clock.slept.get(), GAP, "the full gap must follow the end of the emission");
    }

    #[test]
    fn zero_gap_never_sleeps() {
        let clock = FakeClock::new();
        let mut throttle = Throttle::new(&clock, Duration::ZERO);
        for _ in 0..3 {
            throttle.wait();
        }
        assert_eq!(clock.slept.get(), Duration::ZERO);
    }

    // ── Loading and scheduling ──

    const RANDOM_IR: &str = r#"{"version":1,"name":"Rnd","signed_by":{"user_id":"u1","display_name":"Ada"},"root":"a","nodes":[{"id":"a","type":"random_move"}],"edges":[]}"#;
    const CENTER_IR: &str = r#"{"version":1,"name":"Center","signed_by":{"user_id":"u2","display_name":"Bob"},"root":"r","nodes":[{"id":"r","type":"best_scored"},{"id":"c","type":"prefer_center","weight":2},{"id":"n","type":"random_noise","weight":1}],"edges":[{"from":"c","to":"r","to_port":"scorers"},{"from":"n","to":"r","to_port":"scorers"}]}"#;
    /// A Sieve: take a game win, never hand the opponent one, else random.
    const GUARDED_IR: &str = r#"{"version":3,"name":"Guarded","root":"w","nodes":[{"id":"w","type":"priority_list"},{"id":"win","type":"move_wins_game"},{"id":"safe","type":"move_not"},{"id":"threat","type":"move_sends_to_game_threat"}],"edges":[{"from":"win","to":"w","to_port":"rule_1"},{"from":"safe","to":"w","to_port":"rule_2"},{"from":"threat","to":"safe","to_port":"check"}]}"#;

    fn input(id: &str, ir_json: &str) -> TournamentModelInput {
        TournamentModelInput { id: id.into(), ir_json: ir_json.into() }
    }

    fn three_models() -> Vec<TournamentModelInput> {
        vec![input("rnd", RANDOM_IR), input("center", CENTER_IR), input("guarded", GUARDED_IR)]
    }

    fn xo(schedule: &[ScheduledGame]) -> Vec<(usize, usize, usize)> {
        schedule.iter().map(|g| (g.x, g.o, g.game_index)).collect()
    }

    #[test]
    fn series_schedule_two_models_alternates_x_starting_with_the_first() {
        let two = series_schedule(2, 10);
        assert_eq!(two.len(), 10);
        for (i, g) in two.iter().enumerate() {
            assert_eq!(g.game_index, i);
            assert_eq!((g.x, g.o), if i % 2 == 0 { (0, 1) } else { (1, 0) }, "game {i}");
        }
    }

    #[test]
    fn series_schedule_three_models_plays_every_pair_n_times() {
        let three = series_schedule(3, 12);
        assert_eq!(three.len(), 36);
        for model in 0..3 {
            assert_eq!(three.iter().filter(|g| g.x == model || g.o == model).count(), 24);
            assert_eq!(three.iter().filter(|g| g.x == model).count(), 12);
        }
        for (a, b) in [(0, 1), (0, 2), (1, 2)] {
            let series: Vec<_> = xo(&three).into_iter().filter(|&(x, o, _)| (x, o) == (a, b) || (x, o) == (b, a)).collect();
            assert_eq!(series.len(), 12);
            // Adjacent in the schedule, indices 0..12, X alternating from `a`.
            for (i, &(x, o, idx)) in series.iter().enumerate() {
                assert_eq!(idx, i);
                assert_eq!((x, o), if i % 2 == 0 { (a, b) } else { (b, a) });
            }
        }
        // An odd series gives the first model one extra X.
        let odd = series_schedule(2, 11);
        assert_eq!((odd.iter().filter(|g| g.x == 0).count(), odd.iter().filter(|g| g.x == 1).count()), (6, 5));
        assert_eq!(series_schedule(MAX_MODELS, 100).len(), 100 * MAX_MODELS * (MAX_MODELS - 1) / 2);
    }

    #[test]
    fn games_per_pairing_defaults_to_10_and_rejects_out_of_range() {
        assert_eq!(resolve_games_per_pairing(None).unwrap(), 10);
        assert_eq!(resolve_games_per_pairing(Some(12)).unwrap(), 12);
        assert_eq!(resolve_games_per_pairing(Some(100)).unwrap(), 100);
        let err = resolve_games_per_pairing(Some(9)).unwrap_err();
        assert!(matches!(err, TournamentError::GamesPerPairing(9)));
        assert!(err.to_string().contains("10"), "error must name the minimum: {err}");
        assert!(matches!(resolve_games_per_pairing(Some(101)), Err(TournamentError::GamesPerPairing(101))));
        assert!(matches!(resolve_games_per_pairing(Some(0)), Err(TournamentError::GamesPerPairing(0))));
    }

    #[test]
    fn load_models_enforces_count_limits() {
        assert!(matches!(load_models(vec![]), Err(TournamentError::ModelCount(0))));
        assert!(matches!(load_models(vec![input("a", RANDOM_IR)]), Err(TournamentError::ModelCount(1))));
        let too_many = (0..=MAX_MODELS).map(|i| input(&format!("m{i}"), RANDOM_IR)).collect();
        assert!(matches!(load_models(too_many), Err(TournamentError::ModelCount(21))));
        let max = (0..MAX_MODELS).map(|i| input(&format!("m{i}"), RANDOM_IR)).collect();
        assert_eq!(load_models(max).unwrap().len(), MAX_MODELS);
    }

    #[test]
    fn load_models_rejects_invalid_ir_and_bad_ids() {
        let invalid = r#"{"version":3,"name":"x","root":"a","nodes":[{"id":"a","type":"priority_list"},{"id":"b","type":"eval_centers","points":99999}],"edges":[]}"#;
        let err = load_models(vec![input("a", RANDOM_IR), input("bad", invalid)]).unwrap_err();
        assert!(matches!(err, TournamentError::InvalidModel { ref id, .. } if id == "bad"));

        let err = load_models(vec![input("a", RANDOM_IR), input("b", "not json")]).unwrap_err();
        assert!(matches!(err, TournamentError::InvalidModel { .. }));

        let err = load_models(vec![input("a", RANDOM_IR), input("a", CENTER_IR)]).unwrap_err();
        assert!(matches!(err, TournamentError::DuplicateModelId(id) if id == "a"));

        let err = load_models(vec![input("", RANDOM_IR), input("b", CENTER_IR)]).unwrap_err();
        assert!(matches!(err, TournamentError::EmptyModelId));
    }

    #[test]
    fn unsigned_models_are_accepted() {
        let models = load_models(vec![input("a", GUARDED_IR), input("b", RANDOM_IR)]).unwrap();
        assert!(models[0].ir.signed_by.is_none());
    }

    // ── Full tournaments against a fake host ──

    struct TestHost {
        progress: Mutex<Vec<TournamentProgress>>,
        moves: Mutex<Vec<(Instant, TournamentMove)>>,
        conn: Mutex<Connection>,
        fail_saves: bool,
    }

    impl TestHost {
        fn new(fail_saves: bool) -> Arc<Self> {
            Arc::new(Self {
                progress: Mutex::new(vec![]),
                moves: Mutex::new(vec![]),
                conn: Mutex::new(init_in_memory().unwrap()),
                fail_saves,
            })
        }
    }

    impl TournamentHost for TestHost {
        fn emit_progress(&self, event: &TournamentProgress) {
            self.progress.lock().unwrap().push(event.clone());
        }

        fn emit_move(&self, event: &TournamentMove) {
            self.moves.lock().unwrap().push((Instant::now(), event.clone()));
        }

        fn save_replay(&self, replay: &MatchReplay) -> Result<(), DbError> {
            if self.fail_saves {
                return Err(DbError::Unavailable);
            }
            db::insert_match_replay(&self.conn.lock().unwrap(), replay)
        }
    }

    fn run(
        host: &Arc<TestHost>,
        models: Vec<TournamentModelInput>,
        min_move_gap: Duration,
        workers: usize,
    ) -> Result<TournamentSummary, TournamentError> {
        run_series(host, models, DEFAULT_GAMES_PER_PAIRING, min_move_gap, workers)
    }

    fn run_series(
        host: &Arc<TestHost>,
        models: Vec<TournamentModelInput>,
        games_per_pairing: usize,
        min_move_gap: Duration,
        workers: usize,
    ) -> Result<TournamentSummary, TournamentError> {
        let runtime = tokio::runtime::Builder::new_multi_thread().worker_threads(1).build().unwrap();
        let models = load_models(models)?;
        runtime.block_on(run_tournament(host.clone(), models, games_per_pairing, TournamentConfig { min_move_gap, workers }))
    }

    fn stored_replays(host: &TestHost) -> Vec<MatchReplay> {
        let conn = host.conn.lock().unwrap();
        let ids: Vec<String> = conn
            .prepare("SELECT id FROM tournament_match_replays")
            .unwrap()
            .query_map([], |r| r.get(0))
            .unwrap()
            .collect::<Result<_, _>>()
            .unwrap();
        ids.iter().map(|id| db::get_match_replay(&conn, id).unwrap()).collect()
    }

    #[test]
    fn three_model_tournament_plays_and_persists_every_match() {
        let host = TestHost::new(false);
        let summary = run(&host, three_models(), Duration::ZERO, 3).unwrap();

        // N * n * (n - 1) / 2 matches with the default N = 10, all distinct.
        assert_eq!(summary.games_per_pairing, 10);
        assert_eq!(summary.total_matches, 30);
        assert_eq!(summary.matches.len(), 30);
        let mut ids: Vec<&str> = summary.matches.iter().map(|m| m.match_id.as_str()).collect();
        ids.sort_unstable();
        ids.dedup();
        assert_eq!(ids.len(), 30);

        // Each model played a series of 10 against every other, X in half of them.
        for standing in &summary.standings {
            assert_eq!(standing.wins + standing.losses + standing.draws, 20);
        }
        for a in ["rnd", "center", "guarded"] {
            for b in ["rnd", "center", "guarded"].into_iter().filter(|&b| b != a) {
                let played: Vec<usize> = summary
                    .matches
                    .iter()
                    .filter(|m| m.model_x_id == a && m.model_o_id == b)
                    .map(|m| m.game_index)
                    .collect();
                assert_eq!(played.len(), 5, "{a} as X vs {b}");
                // The model listed first is X at even game indices.
                let first = ["rnd", "center", "guarded"].iter().position(|&m| m == a) < ["rnd", "center", "guarded"].iter().position(|&m| m == b);
                assert!(played.iter().all(|i| (i % 2 == 0) == first), "{a} vs {b}: {played:?}");
            }
        }
        let wins: usize = summary.standings.iter().map(|s| s.wins).sum();
        let losses: usize = summary.standings.iter().map(|s| s.losses).sum();
        let draws: usize = summary.standings.iter().map(|s| s.draws).sum();
        assert_eq!(wins, losses);
        assert_eq!(wins + draws / 2, 30);
        assert_eq!(draws % 2, 0);

        // Authorship from `signed_by` is carried through; unsigned stays null.
        assert_eq!(summary.standings[0].signed_by.as_ref().map(|s| s.display_name.as_str()), Some("Ada"));
        assert!(summary.standings[2].signed_by.is_none());
        assert_eq!(summary.standings[1].name, "Center");

        // DB rows match the summary.
        let replays = stored_replays(&host);
        assert_eq!(replays.len(), 30);
        for m in &summary.matches {
            let row = replays.iter().find(|r| r.id == m.match_id).unwrap();
            assert_eq!(row.tournament_id, summary.tournament_id);
            assert_eq!((&row.model_x_id, &row.model_o_id, row.result), (&m.model_x_id, &m.model_o_id, m.result));
        }
    }

    #[test]
    fn stored_replays_are_legal_ordered_games_matching_their_result() {
        let host = TestHost::new(false);
        run(&host, three_models(), Duration::ZERO, 2).unwrap();

        for replay in stored_replays(&host) {
            let mut state = GameState::initial();
            for (i, m) in replay.moves.iter().enumerate() {
                assert_eq!(m.player, state.turn, "move {i} of {}", replay.id);
                let mv = Move { sb: m.sb, cell: m.cell };
                assert!(legal_moves(&state).contains(&mv), "illegal move {i} of {}", replay.id);
                state = apply_move(&state, mv);
            }
            assert!(game_result(&state).is_some(), "replay {} does not end the game", replay.id);
            assert_eq!(result_of(game_result(&state)), replay.result);
        }
    }

    #[test]
    fn events_report_progress_and_recorded_boards() {
        let host = TestHost::new(false);
        let summary = run(&host, three_models(), Duration::ZERO, 2).unwrap();

        let progress = host.progress.lock().unwrap();
        assert_eq!(progress.len(), 60);
        assert!(progress.iter().all(|p| p.tournament_id == summary.tournament_id && p.total == 30));
        let started: Vec<_> = progress.iter().filter(|p| p.status == MatchStatus::Started).collect();
        let ended: Vec<_> = progress.iter().filter(|p| p.status == MatchStatus::Ended).collect();
        assert_eq!((started.len(), ended.len()), (30, 30));
        assert!(started.iter().all(|p| p.result.is_none()));
        assert!(ended.iter().all(|p| p.result.is_some()));
        let mut counters: Vec<usize> = ended.iter().map(|p| p.completed).collect();
        counters.sort_unstable();
        assert_eq!(counters, (1..=30).collect::<Vec<_>>());
        // Progress events carry the same game index as the summary.
        for m in &summary.matches {
            assert!(ended.iter().any(|p| p.match_id == m.match_id && p.game_index == m.game_index));
        }

        // Boards may be skipped, but each one emitted is a recorded position, in
        // order within its match. The timings cover every move regardless.
        let replays = stored_replays(&host);
        let moves = host.moves.lock().unwrap();
        assert!(!moves.is_empty());
        assert!(started.iter().all(|p| p.move_timings_ms.is_none()));
        for replay in &replays {
            let events: Vec<&TournamentMove> =
                moves.iter().map(|(_, e)| e).filter(|e| e.match_id == replay.id).collect();
            assert!(events.windows(2).all(|w| w[0].move_number < w[1].move_number));
            let timings = ended.iter().find(|p| p.match_id == replay.id).unwrap().move_timings_ms.as_ref().unwrap();
            let count = |player| replay.moves.iter().filter(|m| m.player == player).count();
            assert_eq!((timings.x.len(), timings.o.len()), (count(Player::X), count(Player::O)));
            let game_index = summary.matches.iter().find(|m| m.match_id == replay.id).unwrap().game_index;
            for event in events {
                let recorded = &replay.moves[event.move_number - 1];
                assert_eq!(event.game_index, game_index);
                // A headless custom model answers well within its move timeout.
                assert!(event.elapsed_ms <= MOVE_TIMEOUT.as_millis() as u64 + 1_000, "elapsed {}", event.elapsed_ms);
                assert_eq!((event.mv.sb, event.mv.cell, event.player), (recorded.sb, recorded.cell, recorded.player));
                assert_eq!(event.board.sb[recorded.sb].cells[recorded.cell], Some(recorded.player));
            }
        }
    }

    #[test]
    fn move_events_are_at_least_16ms_apart() {
        let host = TestHost::new(false);
        // Long enough for the emitter to send a good number of frames.
        run_series(&host, vec![input("a", GUARDED_IR), input("b", GUARDED_IR)], MAX_GAMES_PER_PAIRING, MIN_MOVE_GAP, 2).unwrap();

        let moves = host.moves.lock().unwrap();
        assert!(moves.len() > 10, "only {} frames", moves.len());
        for pair in moves.windows(2) {
            let gap = pair[1].0.duration_since(pair[0].0);
            assert!(gap >= Duration::from_millis(15), "gap {gap:?} below the 16ms floor");
        }
    }

    #[test]
    fn simulation_does_not_wait_for_the_emissions() {
        let host = TestHost::new(false);
        let started = Instant::now();
        run(&host, vec![input("a", RANDOM_IR), input("b", RANDOM_IR)], MIN_MOVE_GAP, 4).unwrap();
        let elapsed = started.elapsed();

        let total_moves: usize = stored_replays(&host).iter().map(|r| r.moves.len()).sum();
        let throttled = MIN_MOVE_GAP * u32::try_from(total_moves).unwrap();
        assert!(elapsed < throttled / 4, "{elapsed:?} for {total_moves} moves ({throttled:?} if throttled)");
    }

    fn frame(match_id: &str, move_number: usize) -> TournamentMove {
        TournamentMove {
            tournament_id: "t".into(),
            match_id: match_id.into(),
            game_index: 0,
            move_number,
            player: Player::X,
            mv: Move { sb: 0, cell: 0 },
            board: GameState::initial(),
            elapsed_ms: 0,
        }
    }

    #[test]
    fn frames_coalesce_per_match_and_take_turns() {
        let frames = LatestFrames::default();
        frames.publish(frame("a", 1));
        frames.publish(frame("b", 1));
        frames.publish(frame("a", 2));
        frames.publish(frame("gone", 1));
        frames.discard("gone");

        let clock = FakeClock::new();
        let emitted = Mutex::new(vec![]);
        frames.emit_until_closed(Throttle::new(&clock, GAP), |f| {
            let mut emitted = emitted.lock().unwrap();
            emitted.push((f.match_id.clone(), f.move_number, clock.now.get()));
            match emitted.len() {
                // Simulation goes on at full speed between two emissions.
                1 => (3..=40).for_each(|n| frames.publish(frame("a", n))),
                3 => frames.close(),
                _ => {}
            }
        });
        assert_eq!(
            emitted.into_inner().unwrap(),
            [("a".to_string(), 2, Duration::ZERO), ("b".to_string(), 1, GAP), ("a".to_string(), 40, GAP * 2)]
        );
    }

    #[test]
    fn replay_write_failure_aborts_the_tournament() {
        let host = TestHost::new(true);
        let err = run(&host, three_models(), Duration::ZERO, 2).unwrap_err();
        assert!(matches!(err, TournamentError::Db(DbError::Unavailable)));
    }

    #[test]
    fn custom_series_length_is_played_and_reported() {
        let host = TestHost::new(false);
        let summary = run_series(&host, vec![input("a", RANDOM_IR), input("b", GUARDED_IR)], 12, Duration::ZERO, 2).unwrap();
        assert_eq!((summary.games_per_pairing, summary.total_matches, summary.matches.len()), (12, 12, 12));
        let indices: Vec<usize> = summary.matches.iter().map(|m| m.game_index).collect();
        assert_eq!(indices, (0..12).collect::<Vec<_>>());
        for m in &summary.matches {
            let expected = if m.game_index % 2 == 0 { ("a", "b") } else { ("b", "a") };
            assert_eq!((m.model_x_id.as_str(), m.model_o_id.as_str()), expected);
        }
    }

    #[test]
    fn series_below_the_minimum_plays_no_game() {
        for bad in [9, 101] {
            let host = TestHost::new(false);
            let err = run_series(&host, vec![input("a", RANDOM_IR), input("b", GUARDED_IR)], bad, Duration::ZERO, 2).unwrap_err();
            assert!(matches!(err, TournamentError::GamesPerPairing(n) if n == bad));
            assert!(host.progress.lock().unwrap().is_empty());
            assert!(stored_replays(&host).is_empty());
        }
    }

    #[test]
    fn invalid_models_start_no_matches() {
        let host = TestHost::new(false);
        let err = run(&host, vec![input("a", RANDOM_IR), input("b", "{}")], Duration::ZERO, 2).unwrap_err();
        assert!(matches!(err, TournamentError::InvalidModel { .. }));
        assert!(host.progress.lock().unwrap().is_empty());
    }

    #[test]
    fn json_wire_names_are_camel_case() {
        let progress = TournamentProgress {
            tournament_id: "t".into(),
            match_id: "m".into(),
            status: MatchStatus::Started,
            model_x_id: "x".into(),
            model_o_id: "o".into(),
            game_index: 3,
            result: None,
            move_timings_ms: None,
            completed: 0,
            total: 2,
        };
        let json = serde_json::to_value(&progress).unwrap();
        assert_eq!(json["status"], "started");
        assert_eq!(json["modelXId"], "x");
        assert_eq!(json["gameIndex"], 3);
        assert!(json["result"].is_null());
        assert!(json["moveTimingsMs"].is_null());

        let event = TournamentMove {
            tournament_id: "t".into(),
            match_id: "m".into(),
            game_index: 1,
            move_number: 1,
            player: Player::X,
            mv: Move { sb: 4, cell: 2 },
            board: GameState::initial(),
            elapsed_ms: 7,
        };
        let json = serde_json::to_value(&event).unwrap();
        assert_eq!(json["move"], serde_json::json!({ "sb": 4, "cell": 2 }));
        assert_eq!(json["moveNumber"], 1);
        assert_eq!(json["gameIndex"], 1);
        assert_eq!(json["elapsedMs"], 7);
        assert_eq!(json["player"], "X");
        assert!(json["board"]["activeSb"].is_null());

        let input: TournamentModelInput = serde_json::from_str(r#"{"id":"a","irJson":"{}"}"#).unwrap();
        assert_eq!(input.ir_json, "{}");
    }
}
