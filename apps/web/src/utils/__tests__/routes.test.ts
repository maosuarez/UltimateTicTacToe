import { describe, expect, it } from 'vitest';
import { pageTitleKey } from '../routes';

describe('pageTitleKey', () => {
  it.each([
    ['/', 'home'], ['/create', 'create'], ['/join', 'join'], ['/lobby', 'lobby'], ['/play', 'play'],
    ['/friends', 'friends'], ['/history', 'history'], ['/ranking', 'ranking'], ['/replays', 'replays'],
    ['/replays/abc', 'replay'], ['/profile', 'profile'], ['/profile/u1', 'profile'], ['/achievements', 'achievements'],
    ['/account', 'account'], ['/settings', 'settings'], ['/reset-password', 'resetPassword'],
    ['/confirmed', 'confirmed'], ['/auth/callback', 'authCallback'], ['/ranking/', 'ranking'],
    ['/privacy', 'privacy'], ['/delete-account', 'deleteAccount'],
  ])('names %s', (path, key) => expect(pageTitleKey(path)).toBe(key));

  it.each(['/nope', '/replays/a/b', '/play/x'])('returns null for %s', (path) => expect(pageTitleKey(path)).toBeNull());
});
