import { matchLayout } from '../matchLayout';

describe('matchLayout', () => {
  it('uses the full bars and leaves room for messages on a tall phone', () => {
    const l = matchLayout(390, 844);
    expect(l).toMatchObject({ card: 76, dock: 68 });
    expect(l.bubbleRoom).toBeGreaterThanOrEqual(56);
  });

  it('fits a small phone with system bars without scrolling, and messages go over the card', () => {
    const height = 640 - 72;
    const l = matchLayout(360, height);
    expect(l.board.board + l.chrome.height).toBeLessThanOrEqual(height);
    expect(l.board.cell).toBeGreaterThanOrEqual(33);
    expect(l.bubbleRoom).toBe(0);
  });

  it('keeps the board as wide as the screen allows whenever the bars fit beside it', () => {
    for (const [w, h] of [[360, 640], [390, 763], [412, 843]]) expect(matchLayout(w, h).board.board).toBeGreaterThan(w - 12 - 9);
  });
});
