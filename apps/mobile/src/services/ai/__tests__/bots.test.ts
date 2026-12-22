import { initGame, checkMetaWin, reconstructBoardState } from '@ultimate-tricki/game-core';
import type { GameState, Player } from '@ultimate-tricki/types';
import vectors from '../../../../../../test-vectors/ai-moves.json';
import { DEMO_GAME } from '../../../components/home/demoGame';
import { useGameStore } from '../../../stores/gameStore';
import { BOTS, chooseBotMove, storedBotName } from '../bots';
import { minimaxMove } from '../minimax';
import { Position } from '../position';
import { Slicer } from '../slicer';

const NO_LIMIT = 60_000;
const after = (played: number[][]): GameState =>
  reconstructBoardState(played.map(([sb, cell], i) => ({ n: i + 1, by: (i % 2 === 0 ? 'X' : 'O') as Player, sb, cell })), played.length - 1);

/** Legal moves by the rules, not by the engine under test. */
const isLegal = (g: GameState, m: { sb: number; cell: number }): boolean =>
  g.sb[m.sb].winner === null && g.sb[m.sb].cells[m.cell] === null && (g.activeSb === null || g.activeSb === m.sb);

/** O (sub-boards 4 and 5 won) wins the game with cell 2 of sub-board 3. */
function threat(turn: Player): GameState {
  const g = initGame();
  g.sb[3].cells[0] = 'O';
  g.sb[3].cells[1] = 'O';
  g.sb[4].winner = 'O';
  g.sb[5].winner = 'O';
  g.turn = turn;
  return g;
}

describe('built-in bots', () => {
  it.each(vectors.cases.map((c) => [c.played.length, c] as const))('medium and hard play the shared vector of %i moves', async (_n, c) => {
    const game = after(c.played);
    for (const level of ['medium', 'hard'] as const) {
      const move = await chooseBotMove(game, level, undefined, NO_LIMIT);
      expect([move?.sb, move?.cell]).toEqual(c[level]);
    }
  });

  it.each(['medium', 'hard'] as const)('%s takes a win and does not hand one over', async (level) => {
    expect(await chooseBotMove(threat('O'), level, undefined, NO_LIMIT)).toEqual({ sb: 3, cell: 2 });
    expect((await chooseBotMove(threat('X'), level, undefined, NO_LIMIT))?.cell).not.toBe(3);
  });

  it('every bot plays whole games of legal moves', async () => {
    for (const { level } of BOTS) {
      useGameStore.getState().startAiGame('Ana', level);
      for (let n = 0; useGameStore.getState().gameWinner === null; n++) {
        const { game } = useGameStore.getState();
        const move = await chooseBotMove(game, n % 2 === 0 ? 'easy' : level, undefined, 30);
        expect(move !== null && isLegal(game, move)).toBe(true);
        useGameStore.getState().makeMove(move!.sb, move!.cell);
        expect(useGameStore.getState().game.history).toHaveLength(n + 1);
      }
      expect(await chooseBotMove(useGameStore.getState().game, level)).toBeNull();
    }
  });

  it.each(['easy', 'hard'] as const)('%s answers the widest board within its budget, never holding the thread for long', async (level) => {
    let last = Date.now();
    let longest = 0;
    let on = true;
    const watch = (): void => {
      longest = Math.max(longest, Date.now() - last);
      last = Date.now();
      if (on) setImmediate(watch);
    };
    watch();
    const start = Date.now();
    expect(await chooseBotMove(initGame(), level, undefined, 300)).not.toBeNull();
    on = false;
    // Slices are 10 ms; the margins are for a busy machine.
    expect(Date.now() - start).toBeLessThan(500);
    expect(longest).toBeLessThan(100);
  });

  it('falls back to a legal move with no time at all, and stops when nobody waits', async () => {
    expect(await minimaxMove(Position.from(initGame()), 5, new Slicer(0))).toEqual({ sb: 0, cell: 0 });
    const start = Date.now();
    await chooseBotMove(initGame(), 'hard', () => true, NO_LIMIT);
    expect(Date.now() - start).toBeLessThan(200);
  });

  it('stores the names desktop uses', () => {
    expect(BOTS.map((b) => storedBotName(b.level))).toEqual(['Flattie (Easy)', 'Tactician (Medium)', 'Strategist (Hard)']);
  });
});

describe('demo game of the home screen', () => {
  it('is legal move by move and X wins with the last one', () => {
    DEMO_GAME.forEach((m, i) => {
      const game = reconstructBoardState(DEMO_GAME, i - 1);
      expect(checkMetaWin(game.sb.map((s) => s.winner)).winner).toBeNull();
      expect(game.turn).toBe(m.by);
      expect(isLegal(game, m)).toBe(true);
    });
    expect(checkMetaWin(reconstructBoardState(DEMO_GAME, DEMO_GAME.length - 1).sb.map((s) => s.winner)).winner).toBe('X');
  });
});
