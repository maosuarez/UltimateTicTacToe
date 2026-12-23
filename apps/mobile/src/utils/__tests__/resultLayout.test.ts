import { resultLayout } from '../resultLayout';

const used = (l: ReturnType<typeof resultLayout>): number =>
  l.board + 2 * l.pad + l.title * 1.2 + l.avatar + 24 + l.rating + 4 * l.gap + l.gap + l.primary + l.secondary + 48 + 16;

describe('resultLayout', () => {
  it('has the approved sizes on a common phone', () => {
    expect(resultLayout(390, 844, true)).toMatchObject({ board: 272, title: 50, primary: 68, secondary: 54 });
  });

  it.each([[390, 844], [360, 640], [360, 568]])('fits %dx%d without scrolling, rating included', (w, h) => {
    expect(used(resultLayout(w, h, true))).toBeLessThanOrEqual(h);
  });

  it('keeps every button big enough to touch', () => {
    const { primary, secondary } = resultLayout(320, 480, true);
    expect(Math.min(primary, secondary)).toBeGreaterThanOrEqual(48);
  });
});
