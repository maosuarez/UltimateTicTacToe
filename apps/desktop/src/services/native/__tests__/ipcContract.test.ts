import { describe, expect, it, vi } from 'vitest';
import { pythonAgentService } from '@/services/native/python-agent.service';
import { getLocalTransport } from '@/services/transport/localTransport';
import { agentService } from '@/services/native/agent.service';
import { BUDGET_VERSION, IR_NODE_SPECS, SUPPORTED_IR_VERSIONS, TOURNAMENT_EVENTS } from '@ultimate-tricki/types';
import type {
  CancelLocalTournamentArgs,
  CancelTournamentError,
  GameState,
  IrModel,
  StartCustomModelSessionArgs,
  TournamentMatchReplay,
  TournamentMoveEvent,
  TournamentProgressEvent,
  TournamentSummary,
} from '@ultimate-tricki/types';
import { PYTHON_AGENT_ERROR_KINDS } from '@/types/agent.types';
import type { PythonAgentError, PythonAgentMove, PythonGameStatePayload } from '@/types/agent.types';
import startArgsFile from '../../../../../../test-vectors/ipc/start_custom_model_session.args.json';
import astTurnArgsFile from '../../../../../../test-vectors/ipc/execute_ast_turn.args.json';
import astTurnResultFile from '../../../../../../test-vectors/ipc/execute_ast_turn.result.json';
import moveArgsFile from '../../../../../../test-vectors/ipc/request_move.args.json';
import pythonStartArgsFile from '../../../../../../test-vectors/ipc/start_python_agent_session.args.json';
import pythonMoveArgsFile from '../../../../../../test-vectors/ipc/python_agent_make_move.args.json';
import pythonMoveResultFile from '../../../../../../test-vectors/ipc/python_agent_make_move.result.json';
import pythonErrorFile from '../../../../../../test-vectors/ipc/python_agent_error.json';
import progressFile from '../../../../../../test-vectors/ipc/tournament-progress.event.json';
import moveEventFile from '../../../../../../test-vectors/ipc/tournament-move.event.json';
import summaryFile from '../../../../../../test-vectors/ipc/tournament-summary.json';
import cancelledSummaryFile from '../../../../../../test-vectors/ipc/tournament-summary.cancelled.json';
import cancelArgsFile from '../../../../../../test-vectors/ipc/cancel_local_tournament.args.json';
import cancelErrorFile from '../../../../../../test-vectors/ipc/cancel_local_tournament.error.json';
import replayFile from '../../../../../../test-vectors/ipc/match-replay.json';

// Golden fixtures shared with apps/desktop/src-tauri/src/ipc_tests/contract.rs:
// Rust asserts that what it really sends/accepts has the fixtures' structure,
// this file asserts the fixtures have the structure of the TypeScript types.

// ─── Tiny shape checker ──────────────────────────────────────────────────────

type Check = (value: unknown) => boolean;
/** Must list every key of T (and no other): the compiler enforces it. */
type Shape<T> = { [K in keyof T]-?: Check };

const isString: Check = (v) => typeof v === 'string';
const isCount: Check = (v) => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const oneOf = (...allowed: string[]): Check => (v) => typeof v === 'string' && allowed.includes(v);
const nullable = (check: Check): Check => (v) => v === null || check(v);
const arrayOf = (check: Check): Check => (v) => Array.isArray(v) && v.every(check);
const object = <T>(shape: Shape<T>): Check => (v) => matches(v, shape);

function matches(value: unknown, shape: Record<string, Check>): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>; // narrowed to a plain object just above
  const keys = Object.keys(record).sort();
  const expected = Object.keys(shape).sort();
  return keys.length === expected.length && keys.every((k, i) => k === expected[i]) && expected.every((k) => shape[k](record[k]));
}

function expectShape<T>(value: unknown, shape: Shape<T>): void {
  const record = value as Record<string, unknown>;
  expect(Object.keys(record).sort()).toEqual(Object.keys(shape).sort());
  for (const [key, check] of Object.entries<Check>(shape)) {
    expect(check(record[key]), `${key} = ${JSON.stringify(record[key])}`).toBe(true);
  }
}

const player = oneOf('X', 'O');
const result = oneOf('x_wins', 'o_wins', 'draw');
const cell = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 8;
const move = object<{ sb: number; cell: number }>({ sb: cell, cell });

const subBoardShape: Shape<GameState['sb'][number]> = {
  cells: (v) => Array.isArray(v) && v.length === 9 && v.every(nullable(player)),
  winner: nullable(oneOf('X', 'O', 'draw')),
  winLine: nullable(arrayOf(cell)),
};

const gameStateShape: Shape<GameState> = {
  sb: (v) => Array.isArray(v) && v.length === 9 && v.every(object(subBoardShape)),
  turn: player,
  activeSb: nullable(cell),
  lastMove: nullable(move),
  history: arrayOf(object<GameState['history'][number]>({ n: isCount, by: player, sb: cell, cell })),
};

const signedBy = object<NonNullable<TournamentSummary['standings'][number]['signedBy']>>({
  user_id: isString,
  display_name: isString,
});

const progressShape: Shape<TournamentProgressEvent> = {
  tournamentId: isString,
  matchId: isString,
  status: oneOf('started', 'ended'),
  modelXId: isString,
  modelOId: isString,
  gameIndex: isCount,
  result: nullable(result),
  moveTimingsMs: nullable(
    object<NonNullable<TournamentProgressEvent['moveTimingsMs']>>({ x: arrayOf(isCount), o: arrayOf(isCount) }),
  ),
  timedOutMoves: nullable(object<NonNullable<TournamentProgressEvent['timedOutMoves']>>({ x: isCount, o: isCount })),
  completed: isCount,
  total: isCount,
};

const moveEventShape: Shape<TournamentMoveEvent> = {
  tournamentId: isString,
  matchId: isString,
  gameIndex: isCount,
  moveNumber: (v) => isCount(v) && typeof v === 'number' && v >= 1,
  player,
  move,
  board: object(gameStateShape),
  elapsedMs: isCount,
};

const summaryShape: Shape<TournamentSummary> = {
  tournamentId: isString,
  outcome: oneOf('completed', 'cancelled'),
  gamesPerPairing: isCount,
  totalMatches: isCount,
  standings: arrayOf(
    object<TournamentSummary['standings'][number]>({
      modelId: isString,
      name: isString,
      signedBy: nullable(signedBy),
      wins: isCount,
      losses: isCount,
      draws: isCount,
    }),
  ),
  matches: arrayOf(
    object<TournamentSummary['matches'][number]>({
      matchId: isString, modelXId: isString, modelOId: isString, gameIndex: isCount, result,
    }),
  ),
};

const replayShape: Shape<TournamentMatchReplay> = {
  id: isString,
  tournamentId: isString,
  modelXId: isString,
  modelOId: isString,
  result,
  moves: arrayOf(object<TournamentMatchReplay['moves'][number]>({ sb: cell, cell, player })),
  seed: nullable(Number.isSafeInteger),
  budgetVersion: nullable(isCount),
  timedOut: (v) => typeof v === 'boolean',
};

const irShape: Shape<IrModel> = {
  // Both IR versions stay readable: already-registered models are v1 and their
  // hash is recorded server-side, so this fixture must keep validating as-is.
  version: (v) => SUPPORTED_IR_VERSIONS.some((supported) => supported === v),
  name: isString,
  signed_by: nullable(signedBy),
  root: isString,
  nodes: arrayOf((v) => {
    const type = typeof v === 'object' && v !== null && 'type' in v ? v.type : undefined;
    return oneOf(...Object.keys(IR_NODE_SPECS))(type);
  }),
  edges: arrayOf(object<IrModel['edges'][number]>({ from: isString, to: isString, to_port: isString })),
};

const coord: Check = (v) => Array.isArray(v) && v.length === 2 && v.every(cell);

const pythonStateShape: Shape<PythonGameStatePayload> = {
  board: (v) =>
    Array.isArray(v) && v.length === 9 &&
    v.every((sb) => Array.isArray(sb) && sb.length === 9 && sb.every((c) => [1, -1, 0].includes(c))),
  activeSubboard: nullable((v) => Array.isArray(v) && v.length === 2 && v.every((c) => [0, 1, 2].includes(c))),
  player: (v) => v === 1 || v === -1,
  validMoves: arrayOf(coord),
};

const pythonMoveShape: Shape<PythonAgentMove> = { macroRow: cell, macroCol: cell };

// ─── Commands ────────────────────────────────────────────────────────────────

describe('IPC contract fixtures (shared with the Rust command tests)', () => {
  it('start_custom_model_session args: { irJson } holding a serialized IrModel', () => {
    const args = startArgsFile.sample satisfies StartCustomModelSessionArgs;
    expect(Object.keys(args)).toEqual(['irJson']);
    const ir: unknown = JSON.parse(args.irJson);
    expectShape<IrModel>(ir, irShape);
  });

  it('execute_ast_turn args: { irJson, gameState, deadlineMs, seed } holding a v2 IrModel', () => {
    // No `satisfies` here, as in the request_move case below: a JSON import
    // widens gameState.turn to `string`, so the shape is checked structurally.
    const args = astTurnArgsFile.sample;
    expect(Object.keys(args).sort()).toEqual(['deadlineMs', 'gameState', 'irJson', 'seed']);
    expect(isString(args.irJson)).toBe(true);
    expect(isCount(args.deadlineMs)).toBe(true);
    expect(Number.isSafeInteger(args.seed)).toBe(true);
    expectShape<GameState>(args.gameState, gameStateShape);
    const ir: unknown = JSON.parse(args.irJson);
    expectShape<IrModel>(ir, irShape);
    // The Laboratory's reason for existing: this fixture exercises a v2 rule block.
    expect(ir).toMatchObject({ version: 2 });
  });

  it('execute_ast_turn result: the move and whether the time limit cut it', async () => {
    const invoke = vi.spyOn(getLocalTransport(), 'invoke').mockResolvedValue(astTurnResultFile.sample);
    const { irJson, gameState, deadlineMs, seed } = astTurnArgsFile.sample;
    await expect(agentService.executeAstTurn(irJson, gameState as unknown as GameState, deadlineMs, seed)).resolves.toEqual(astTurnResultFile.sample);
    expect(invoke).toHaveBeenCalledWith('execute_ast_turn', astTurnArgsFile.sample);
    invoke.mockRestore();
  });

  it('BUDGET_VERSION is the one the engine records', () => {
    expect(replayFile.sample.budgetVersion).toBe(BUDGET_VERSION);
  });

  it('request_move args: { sessionId, gameState, deadlineMs } as agentService.requestMove sends them', () => {
    const args = moveArgsFile.sample;
    expect(Object.keys(args).sort()).toEqual(['deadlineMs', 'gameState', 'sessionId']);
    expect(isString(args.sessionId) && isCount(args.deadlineMs)).toBe(true);
    expectShape<GameState>(args.gameState, gameStateShape);
  });

  it('start_python_agent_session args: { agentName }, as pythonAgentService.startSession sends them', async () => {
    const invoke = vi.spyOn(getLocalTransport(), 'invoke').mockResolvedValue('session');
    await pythonAgentService.startSession(pythonStartArgsFile.sample.agentName);
    expect(invoke).toHaveBeenCalledWith('start_python_agent_session', pythonStartArgsFile.sample);
    invoke.mockRestore();
  });

  it('python_agent_make_move: { sessionId, gameState } in, { macroRow, macroCol } out', () => {
    const args = pythonMoveArgsFile.sample;
    expect(Object.keys(args).sort()).toEqual(['gameState', 'sessionId']);
    expect(isString(args.sessionId)).toBe(true);
    expectShape<PythonGameStatePayload>(args.gameState, pythonStateShape);
    expectShape<PythonAgentMove>(pythonMoveResultFile.sample, pythonMoveShape);
  });

  it('python agent session errors: { kind, message, stderrTail }', () => {
    expectShape<PythonAgentError>(pythonErrorFile.sample, {
      kind: oneOf(...PYTHON_AGENT_ERROR_KINDS),
      message: isString,
      stderrTail: nullable(isString),
    });
  });

  it('cancel_local_tournament: { tournamentId } in, { kind } on rejection', () => {
    expectShape<CancelLocalTournamentArgs>(cancelArgsFile.sample, { tournamentId: isString });
    expectShape<CancelTournamentError>(cancelErrorFile.sample, { kind: oneOf('notRunning') });
  });

  it('get_match_replay / tournament results use camelCase, IR authorship stays snake_case', () => {
    expectShape<TournamentMatchReplay>(replayFile.sample, replayShape);
    expectShape<TournamentSummary>(summaryFile.sample, summaryShape);
    expectShape<TournamentSummary>(cancelledSummaryFile.sample, summaryShape);
    const withAuthor = summaryFile.sample.standings.find((s) => s.signedBy !== null);
    expect(Object.keys(withAuthor?.signedBy ?? {}).sort()).toEqual(['display_name', 'user_id']);
  });
});

// ─── Events ──────────────────────────────────────────────────────────────────

describe('tournament event fixtures', () => {
  it('tournament-progress: a started payload (result null) and an ended one', () => {
    expectShape<TournamentProgressEvent>(progressFile.sample.started, progressShape);
    expectShape<TournamentProgressEvent>(progressFile.sample.ended, progressShape);
    expect(progressFile.sample.started.status).toBe('started');
    expect(progressFile.sample.started.result).toBeNull();
    expect(progressFile.sample.ended.status).toBe('ended');
    expect(progressFile.sample.ended.result).not.toBeNull();
  });

  it('tournament-move: move, player and a full board with empty history', () => {
    expectShape<TournamentMoveEvent>(moveEventFile.sample, moveEventShape);
    expect(moveEventFile.sample.board.history).toEqual([]);
    expect(moveEventFile.sample.board.lastMove).toEqual(moveEventFile.sample.move);
  });

  it('the event names the Rust side emits are the ones the service listens to', () => {
    expect(TOURNAMENT_EVENTS).toEqual({ progress: 'tournament-progress', move: 'tournament-move' });
  });
});

describe('the shape checker', () => {
  it('rejects extra, missing and retyped fields', () => {
    const good = progressFile.sample.started;
    expect(matches(good, progressShape)).toBe(true);
    expect(matches({ ...good, extra: 1 }, progressShape)).toBe(false);
    const { total: _total, ...missing } = good;
    expect(matches(missing, progressShape)).toBe(false);
    expect(matches({ ...good, completed: '0' }, progressShape)).toBe(false);
    expect(matches({ ...good, status: 'done' }, progressShape)).toBe(false);
  });
});
