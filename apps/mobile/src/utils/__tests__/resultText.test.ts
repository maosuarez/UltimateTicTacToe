import type { TFunction } from 'i18next';
import { endingText, joinLine, outcomeTitle, shortDuration, winnerTitle } from '../resultText';

const t = ((key: string, vars?: Record<string, string>) => (vars ? `${key}:${Object.values(vars).join()}` : key)) as unknown as TFunction;

describe('result texts', () => {
  it('names a draw as a draw, whatever the stored reason says', () => {
    expect(endingText('draw', 'grid_victory', null, t)).toBe('result.how.draw');
    expect(outcomeTitle('draw', t)).toBe('result.draw');
  });

  it('says who gave up, ran out of time or left: the rival by name, the reader as "you"', () => {
    expect(endingText('win', 'resignation', 'Bea', t)).toBe('result.how.resignation:Bea');
    expect(endingText('loss', 'timeout', null, t)).toBe('result.how.timeoutYou');
    expect(endingText('win', 'grid_victory', 'Bea', t)).toBe('result.how.line');
  });

  it('adds the side only when both players share a name', () => {
    expect(winnerTitle('O', 'Ana', 'Luis', t)).toBe('result.nameWon:Luis');
    expect(winnerTitle('O', 'Ana', 'Ana', t)).toBe('result.nameWon:Ana (O)');
  });

  it('leaves an unknown duration out', () => {
    expect(joinLine('A', shortDuration(192))).toBe('A · 3:12');
    expect(joinLine('A', shortDuration(0))).toBe('A');
  });
});
