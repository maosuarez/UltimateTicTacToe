import { describe, expect, it } from 'vitest';
import { AVATAR_PRESETS, PLAYER_AVATAR_IDS, accountAvatarUrl, defaultAvatarId, isProviderPhoto, parsePresetAvatarId } from '@ultimate-tricki/ui/avatars';

const ID = '3f2b8c1e-5a77-4c0e-9d53-0c4b1a9e7d21';

describe('avatars of the accounts', () => {
  it('offers 24 figures and still draws the retired ones', () => {
    expect(PLAYER_AVATAR_IDS).toHaveLength(24);
    for (const id of PLAYER_AVATAR_IDS) expect(AVATAR_PRESETS[id]).toMatch(/^<svg viewBox="0 0 64 64"/);
    expect(PLAYER_AVATAR_IDS).not.toContain('cyber-1');
    expect(parsePresetAvatarId('preset:cyber-1')).toBe('cyber-1');
  });

  // Changing this value gives every account without a choice another figure.
  it('always gives the same figure to the same account', () => {
    expect(defaultAvatarId(ID)).toBe('ninja');
  });

  it('spreads the accounts over all the figures', () => {
    const count = new Map<string, number>();
    for (let i = 0; i < 2400; i++) {
      const id = defaultAvatarId(`${i.toString(16).padStart(8, '0')}-5a77-4c0e-9d53-0c4b1a9e7d21`);
      count.set(id, (count.get(id) ?? 0) + 1);
    }
    expect(count.size).toBe(24);
    expect(Math.max(...count.values())).toBeLessThan(200);
  });

  it('puts the choice first, then the photo of the provider, then the figure of the account', () => {
    const own = `preset:${defaultAvatarId(ID)}`;
    expect(accountAvatarUrl('preset:owl', ID)).toBe('preset:owl');
    expect(accountAvatarUrl('https://avatars.githubusercontent.com/u/1?v=4', ID)).toBe('https://avatars.githubusercontent.com/u/1?v=4');
    expect(accountAvatarUrl(null, ID)).toBe(own);
    expect(accountAvatarUrl('preset:unknown', ID)).toBe(own);
    expect(accountAvatarUrl(null, null)).toBeNull();
  });

  it('takes photos only from the sign-in providers', () => {
    expect(isProviderPhoto('https://lh3.googleusercontent.com/a/x')).toBe(true);
    for (const url of ['https://example.com/a.png', 'http://lh3.googleusercontent.com/a', 'https://raw.githubusercontent.com/u/r/a.png', 'https://lh3.googleusercontent.com.evil.com/a', 'https://evil.com/https://lh3.googleusercontent.com/a']) {
      expect(isProviderPhoto(url)).toBe(false);
    }
  });
});
