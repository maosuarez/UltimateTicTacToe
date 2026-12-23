// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import i18n, { setAppLanguage } from '@/services/i18n';
import type { RemoteMatch } from '@/types/match.types';
import type { FriendWithStatus } from '@/types/friends.types';
import type { RankingEntry } from '@/types/api.types';
import type { UserProfile, UserStats } from '@/types/user.types';

const stored = (id: string, opponent: string): RemoteMatch => ({
  id, mode: 'ai', playerXId: 'me', playerOId: null, playerXName: 'nova', playerOName: opponent, result: 'x_wins',
  totalMoves: 21, durationSeconds: 95, ratingChangeX: 0, ratingChangeO: 0,
  startedAt: '2026-12-01T10:00:00Z', endedAt: '2026-12-01T10:01:35Z', createdAt: '2026-12-01T10:01:35Z',
});
// Every variant a build ever wrote, plus a custom agent whose name has parentheses.
const MATCHES = [stored('a', 'Flattie (Difícil)'), stored('b', 'Tactician (Medium)'), stored('c', 'Strategist (Hard)'), stored('d', 'Neural Master (Difícil)')];

const friend: FriendWithStatus = {
  friendship: { id: 'f1', requesterId: 'me', addresseeId: 'fr', status: 'accepted', createdAt: '', updatedAt: '' },
  profile: { id: 'fr', username: 'Friendly', displayName: 'Friendly', avatarUrl: null, countryCode: null, bio: null, rating: 1100, createdAt: '', updatedAt: '' },
  onlineStatus: 'offline',
};
const rankProfile = (id: string, username: string, rating: number): UserProfile => ({ id, username, displayName: username, avatarUrl: null, countryCode: null, bio: null, rating, createdAt: '', updatedAt: '' });
const ranking: RankingEntry[] = [1, 2, 3, 4].map((rank) => ({
  rank, profile: rankProfile(`u${rank}`, `player${rank}`, 2000 - rank * 100),
  stats: { totalMatches: 40, wins: 25 } as unknown as UserStats,
}));

vi.mock('@/hooks/useReplays', () => ({ useReplays: () => ({ replays: MATCHES, loading: false, error: null, refresh: vi.fn() }) }));
vi.mock('@/hooks/useMatchHistory', () => ({ useMatchHistory: () => ({ matches: MATCHES, loading: false, error: null, refresh: vi.fn() }) }));
vi.mock('@/hooks/useRanking', () => ({ useRanking: () => ({ entries: ranking, myEntry: ranking[0], loading: false, error: null, refresh: vi.fn() }) }));
vi.mock('@/hooks/useFriends', () => ({
  useFriends: () => ({
    friends: [friend], requests: [], sentRequests: [], suggested: [], onlineCount: 0, awayCount: 0, offlineCount: 1, loading: false, error: null,
    refresh: vi.fn(), sendRequest: vi.fn(), acceptRequest: vi.fn(), rejectRequest: vi.fn(), cancelRequest: vi.fn(),
  }),
}));
vi.mock('@/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({
    profile: { id: 'me', username: 'nova', rating: 1234 } as UserProfile,
    stats: { totalMatches: 8, wins: 5, winStreak: 2, totalMoves: 300, averageMoveTimeMs: 4000, lastMatchAt: '2026-12-01T10:00:00Z' } as unknown as UserStats,
    globalRanking: ranking, recentMatches: MATCHES, isLoading: false,
    profileError: null, statsError: null, rankingStatus: 'ready', rankingError: null, recentStatus: 'ready', recentError: null,
    retryRecent: vi.fn(), retryProfile: vi.fn(), retryStats: vi.fn(), retryRanking: vi.fn(),
  }),
}));
vi.mock('@/components/replay/ReplayThumbnail', () => ({ ReplayThumbnail: () => null }));
vi.mock('@/components/game/MetaBoard', () => ({ MetaBoard: () => null }));

const { useUserStore } = await import('@/stores/userStore');
const { ViewDashboard } = await import('@/pages/HomePage');
const { ViewHistory } = await import('@/pages/HistoryPage');
const { ViewReplays } = await import('@/pages/ReplaysPage');
const { ViewFriends } = await import('@/pages/FriendsPage');
const { ViewRanking } = await import('@/pages/RankingPage');

const nav = { navigate: vi.fn(), blueColor: '#00f', redColor: '#f00' };
const screens = {
  Home: () => <ViewDashboard {...nav} onSelectReplay={vi.fn()} />,
  History: () => <ViewHistory {...nav} onSelectReplay={vi.fn()} />,
  'Saved replays': () => <ViewReplays {...nav} onSelectReplay={vi.fn()} />,
  Friends: () => <ViewFriends {...nav} />,
  Ranking: () => <ViewRanking {...nav} />,
} as const;

/** English interface sentences that must not be on a Spanish screen. */
const ENGLISH = [/\bHome\b/, /\bVictory\b/, /\bDefeat\b/, /\bmoves\b/, /\bWins\b/, /\bView all\b/, /\bRecent Matches\b/, /\bSaved Replays\b/, /\bView Replay\b/, /\bOffline\b/, /\bLoading\b/, /\bmatches\b/, /\bGlobal Ranking\b/, /\bSeason\b/, /\bAccept\b/, /\bRequests\b/, /\bAdd Friend\b/];

beforeEach(() => { useUserStore.setState({ session: { userId: 'me' } as never }); });
afterEach(async () => { cleanup(); await setAppLanguage('en'); void i18n; });

describe.each(Object.entries(screens))('%s', (_name, screen) => {
  it('is entirely Spanish when the interface is Spanish', async () => {
    await setAppLanguage('es');
    const { container } = render(screen());
    const text = container.textContent ?? '';
    for (const word of ENGLISH) expect(text, String(word)).not.toMatch(word);
    expect(text).not.toMatch(/\b(undefined|NaN)\b/);
  });

  it('keeps showing English when the interface is English', async () => {
    const { container } = render(screen());
    expect(container.textContent ?? '').toMatch(/[A-Za-z]{3,}/);
    expect(container.textContent ?? '').not.toMatch(/(Flattie|Tactician|Strategist) \((Fácil|Medio|Difícil|Experto)\)|Sin conexión/);
  });
});

describe('AI opponents stored before and after the change', () => {
  it.each([['History'], ['Saved replays'], ['Home']] as const)('%s shows the difficulty in the viewer\'s language', async (name) => {
    await setAppLanguage('es');
    const es = render(screens[name]());
    expect(es.container.textContent).toContain('Flattie (Difícil)');
    expect(es.container.textContent).toContain('Tactician (Medio)');
    expect(es.container.textContent).toContain('Strategist (Difícil)');
    expect(es.container.textContent).toContain('Neural Master (Difícil)');
    cleanup();

    await setAppLanguage('en');
    const en = render(screens[name]());
    expect(en.container.textContent).toContain('Flattie (Hard)');
    expect(en.container.textContent).toContain('Tactician (Medium)');
    expect(en.container.textContent).toContain('Strategist (Hard)');
    // A custom agent keeps the name its author gave it, whatever the language.
    expect(en.container.textContent).toContain('Neural Master (Difícil)');
  });
});

describe('friends status', () => {
  it('says offline in English and desconectado in Spanish, from the status and not from stored text', async () => {
    const en = render(screens.Friends());
    expect(en.container.textContent).toContain('Offline');
    cleanup();
    await setAppLanguage('es');
    const es = render(screens.Friends());
    expect(es.container.textContent).toContain('Desconectado');
    expect(es.container.textContent).not.toContain('Offline');
    expect(es.container.textContent).not.toContain('Sin conexión');
  });
});
