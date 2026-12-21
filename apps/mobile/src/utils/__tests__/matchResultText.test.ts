import i18n from '../../services/i18n';
import { matchResultText as raw, resultLabelText, sideOf } from '../matchResultText';

// The label is a code; these tests read it the way the screen does, in English.
const matchResultText = (input: Parameters<typeof raw>[0]) => {
  const { label, tone } = raw(input);
  return { label: resultLabelText(label, i18n.t), tone };
};

const base = { nameX: 'Ana', nameO: 'Ben' } as const;

describe('matchResultText', () => {
  it.each([
    ['X won as X', 'x_wins', 'X', 'Victory', 'win'],
    ['X won as O', 'x_wins', 'O', 'Defeat', 'loss'],
    ['O won as O', 'o_wins', 'O', 'Victory', 'win'],
    ['O won as X', 'o_wins', 'X', 'Defeat', 'loss'],
  ] as const)('%s between accounts', (_n, result, side, label, tone) => {
    expect(matchResultText({ ...base, result, mode: 'online', side })).toEqual({ label, tone });
  });

  it('works the same against the AI', () => {
    expect(matchResultText({ ...base, result: 'o_wins', mode: 'ai', side: 'X' }).label).toBe('Defeat');
  });

  it('is a Draw from either side and without one', () => {
    for (const side of ['X', 'O', null] as const) expect(matchResultText({ ...base, result: 'draw', mode: 'online', side }).label).toBe('Draw');
  });

  it('names the winner in a local two-player game, whoever looks', () => {
    expect(matchResultText({ ...base, result: 'o_wins', mode: 'local', side: 'X' }).label).toBe('O (Ben) won');
    expect(matchResultText({ ...base, result: 'x_wins', mode: 'local', side: null }).label).toBe('X (Ana) won');
  });

  it('names the winner when the viewer was not in the match', () => {
    expect(matchResultText({ ...base, result: 'x_wins', mode: 'online', side: null }).label).toBe('X (Ana) won');
  });

  it('says abandoned, never a raw value', () => {
    const { label } = matchResultText({ ...base, result: 'abandoned', mode: 'online', side: 'X' });
    expect(label).toBe('Abandoned');
    expect(label).not.toMatch(/_|WINS/);
  });
});

describe('sideOf', () => {
  it('finds the side by account and is null for anyone else', () => {
    expect(sideOf('a', 'a', 'b')).toBe('X');
    expect(sideOf('b', 'a', 'b')).toBe('O');
    expect(sideOf('c', 'a', 'b')).toBeNull();
    expect(sideOf(null, null, null)).toBeNull();
  });
});
