import { computeBoardLayout, layoutForCell, minCellFor, MAX_BOARD } from '../boardLayout';

// Chrome the local screen really keeps: 6 points of padding on each side and, vertically,
// padding + status row + gaps + actions row.
const local = (w: number, h: number, insets = { x: 0, y: 0 }) =>
  computeBoardLayout({ screenWidth: w, screenHeight: h, chromeWidth: 12 + insets.x, chromeHeight: 120 + insets.y });

describe('computeBoardLayout', () => {
  it('gives cells of at least 36 at 390 wide', () => {
    for (const h of [700, 844, 932]) expect(local(390, h).cell).toBeGreaterThanOrEqual(36);
  });

  it('gives cells of at least 33 at 360 wide', () => {
    for (const h of [640, 800]) expect(local(360, h).cell).toBeGreaterThanOrEqual(33);
  });

  it('keeps the whole board inside the available width', () => {
    for (const w of [320, 360, 390, 412, 430]) {
      const { board } = local(w, 900);
      expect(board).toBeLessThanOrEqual(w - 12);
    }
  });

  it('subtracts side insets (landscape notch) from the width', () => {
    expect(local(390, 900, { x: 60, y: 0 }).board).toBeLessThanOrEqual(390 - 12 - 60);
  });

  it('lets height limit the board when there is room to shrink', () => {
    const tall = local(430, 900);
    const short = local(430, 520);
    expect(short.cell).toBeLessThan(tall.cell);
    expect(short.board).toBeLessThanOrEqual(520 - 120);
  });

  it('keeps the minimum cell when height is the limit: width wins and the screen scrolls', () => {
    expect(local(360, 400).cell).toBe(minCellFor(360));
    expect(local(390, 400).cell).toBe(minCellFor(390));
  });

  it('subtracts vertical insets from the height', () => {
    expect(local(430, 560, { x: 0, y: 80 }).cell).toBeLessThan(local(430, 560).cell);
  });

  it('caps the board on wide screens', () => {
    expect(local(1200, 1600).board).toBeLessThanOrEqual(MAX_BOARD);
  });

  it('adds up exactly: board = 3 sub-boards + gaps, sub-board = 3 cells + gaps', () => {
    const l = layoutForCell(30);
    expect(l.sub).toBe(3 * 30 + 2 * 2 + 2 * 2);
    expect(l.board).toBe(3 * l.sub + 2 * 5 + 2 * 4);
  });
});
