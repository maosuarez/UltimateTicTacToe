import type { Screen } from '../../types/navigation.types';
import { goBack, initialHistory, navigateTo, type ScreenHistory } from '../screenHistory';

const SCREENS: Screen[] = ['home', 'local', 'online', 'account', 'ranking', 'history', 'friends', 'achievements', 'profile', 'settings'];
const at = (current: Screen, ...stack: Screen[]): ScreenHistory => ({ current, stack });

describe('goBack', () => {
  it('lets the system close the app only from Play', () => {
    expect(goBack(initialHistory)).toBeNull();
    for (const s of SCREENS.filter((x) => x !== 'home')) {
      expect(goBack(at(s))).toEqual(initialHistory);
    }
  });

  it('returns a secondary screen to the one that opened it', () => {
    expect(goBack(at('settings', 'profile'))?.current).toBe('profile');
    expect(goBack(at('achievements', 'profile'))?.current).toBe('profile');
    expect(goBack(at('account', 'home'))?.current).toBe('home');
    expect(goBack(at('account', 'local'))?.current).toBe('local');
    expect(goBack(at('local', 'home'))?.current).toBe('home');
    expect(goBack(at('online', 'home'))?.current).toBe('home');
  });

  it('goes tab -> Play, then exits', () => {
    const afterTab = goBack(navigateTo(initialHistory, 'ranking'));
    expect(afterTab?.current).toBe('home');
    expect(goBack(afterTab as ScreenHistory)).toBeNull();
  });
});

describe('navigateTo', () => {
  it('pushes secondary screens and clears the stack on a tab switch', () => {
    let h = navigateTo(initialHistory, 'profile');
    h = navigateTo(h, 'settings');
    expect(h).toEqual(at('settings', 'profile'));
    expect(navigateTo(h, 'ranking')).toEqual(at('ranking'));
    expect(navigateTo(h, 'home')).toEqual(initialHistory);
  });

  it('does not loop between two screens or grow without bound', () => {
    let h = initialHistory;
    for (let i = 0; i < 50; i++) {
      h = navigateTo(h, 'local');
      h = navigateTo(h, 'account');
    }
    expect(h.stack.length).toBeLessThanOrEqual(SCREENS.length);
    // Back from account reaches local once, then home, then exit: no ping-pong.
    const seen: Screen[] = [];
    let cur: ScreenHistory | null = h;
    while (cur) { seen.push(cur.current); cur = goBack(cur); }
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen[seen.length - 1]).toBe('home');
  });

  it('ignores navigating to the current screen', () => {
    const h = at('settings', 'profile');
    expect(navigateTo(h, 'settings')).toBe(h);
  });

  it('keeps the stack bounded for any sequence of screens', () => {
    let h = initialHistory;
    for (let i = 0; i < 500; i++) h = navigateTo(h, SCREENS[(i * 7 + 3) % SCREENS.length]);
    expect(h.stack.length).toBeLessThan(SCREENS.length);
  });
});
