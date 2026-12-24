import { achievementProgress, orderAchievements } from '../achievementProgress';
import { DEFAULT_GAME_PREFS, parseGamePrefs } from '../gamePrefs';
import { ratingHistory } from '../ratingHistory';
import { MARK_COLORS } from '../../theme/markColors';
import { medalSvg, MEDAL_IDS } from '@ultimate-tricki/ui/medals';
import en from '../../locales/en.json';
import type { AchievementWithStatus } from '../../types/achievement.types';
import type { RemoteMatch } from '../../types/match.types';
import type { UserStats } from '../../types/user.types';

const match = (day: number, change: number, over: Partial<RemoteMatch> = {}): RemoteMatch => ({
  id: `m${day}`, mode: 'online', playerXId: 'me', playerOId: 'other', ratingChangeX: change, ratingChangeO: -change, isRated: true,
  createdAt: new Date(Date.UTC(2026, 0, day)).toISOString(), ...over,
} as RemoteMatch);

describe('ratingHistory', () => {
  it('walks back from the current rating, in any order of the matches and on any side', () => {
    const h = ratingHistory([match(3, -20), match(1, 30), match(2, -15, { playerXId: 'other', playerOId: 'me' })], 'me', 1025);
    expect(h).toEqual({ points: [1000, 1030, 1045, 1025], best: 1045, recent: 25, recentCount: 3 });
  });

  it('counts the last ten for the change, and keeps a best mark older than the line', () => {
    const h = ratingHistory([...Array.from({ length: 50 }, (_, i) => match(i + 2, i < 5 ? -40 : 1)), match(1, 300)], 'me', 1145);
    expect(h?.recent).toBe(10);
    expect(h?.recentCount).toBe(10);
    expect(h?.points).toHaveLength(40);
    expect(h?.best).toBe(1300);
  });

  it('has nothing to draw without rated matches', () => {
    expect(ratingHistory([match(1, 0, { isRated: false }), match(2, 0, { mode: 'ai' })], 'me', 1200)).toBeNull();
  });
});

describe('achievements', () => {
  const stats = { totalMatches: 66, winStreak: 7 } as UserStats;
  it('counts what is stored and nothing else', () => {
    expect(achievementProgress('centurion', stats, 1256)).toEqual({ done: 66, goal: 100 });
    expect(achievementProgress('on_fire', stats, 1256)).toEqual({ done: 5, goal: 5 });
    expect(achievementProgress('grandmaster', null, 1256)).toEqual({ done: 1256, goal: 2000 });
    expect(achievementProgress('centurion', null, null)).toBeNull();
    expect(achievementProgress('traveler', stats, 1256)).toBeNull();
  });

  it('puts the earned ones first by date and then the closest', () => {
    const a = (id: string, unlockedAt: string | null, isHidden = false) => ({ id, unlockedAt, unlocked: unlockedAt !== null, isHidden }) as AchievementWithStatus;
    const share: Record<string, number> = { near: 0.9, far: 0.1, secret: 1 };
    const order = orderAchievements([a('secret', null, true), a('far', null), a('new', '2026-12-19'), a('near', null), a('old', '2026-12-01')], (id) => share[id]);
    expect(order.map((x) => x.id)).toEqual(['old', 'new', 'near', 'far', 'secret']);
  });

  it('has a medal of its own for each one, and a padlock for a secret', () => {
    expect([...MEDAL_IDS].sort()).toEqual(Object.keys(en.achievements.items).sort());
    expect(new Set(MEDAL_IDS.map((id) => medalSvg(id, true, false))).size).toBe(MEDAL_IDS.length);
    expect(medalSvg('diamond', false, true)).toBe(medalSvg('traveler', false, true));
  });
});

describe('parseGamePrefs', () => {
  it('reads what older versions saved and ignores what it cannot use', () => {
    expect(parseGamePrefs({ vibrate: false, confirmMoves: 'yes', colorX: MARK_COLORS.X.green, colorO: MARK_COLORS.X.green })).toEqual({ vibrate: false, colorX: MARK_COLORS.X.green });
    expect(parseGamePrefs(null)).toEqual({});
    expect(parseGamePrefs(DEFAULT_GAME_PREFS)).toEqual(DEFAULT_GAME_PREFS);
  });
});
