import { describe, expect, it } from 'vitest';
import { buildAccentVars } from '@ultimate-tricki/ui';

describe('buildAccentVars', () => {
  it('drives primary tokens and --blue aliases from the Player X color', () => {
    const vars = buildAccentVars('#22C55E');
    expect(vars['--primary']).toBe('#22C55E');
    expect(vars['--blue']).toBe('#22C55E');
    expect(vars['--primary-hi']).toBe(vars['--blue-hi']);
    expect(vars['--primary-dim']).toBe(vars['--blue-dim']);
    expect(vars['--primary-hi']).toContain('#22C55E');
    expect(vars['--primary-dim']).toMatch(/transparent\)$/);
  });
});
