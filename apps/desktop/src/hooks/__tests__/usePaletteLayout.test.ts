import { describe, it, expect } from 'vitest';
import { PALETTE_DEFAULT_WIDTH, PALETTE_MAX_WIDTH, PALETTE_MIN_WIDTH, clampPaletteWidth } from '@/hooks/usePaletteLayout';

describe('clampPaletteWidth', () => {
  it('keeps widths within the palette limits', () => {
    expect(clampPaletteWidth(10)).toBe(PALETTE_MIN_WIDTH);
    expect(clampPaletteWidth(5000)).toBe(PALETTE_MAX_WIDTH);
    expect(clampPaletteWidth(400.6)).toBe(401);
  });

  it('falls back to the default for non-finite input', () => {
    expect(clampPaletteWidth(Number.NaN)).toBe(PALETTE_DEFAULT_WIDTH);
  });
});
