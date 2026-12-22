import { beforeEach, describe, expect, it, vi } from 'vitest';

const range = vi.fn();
const rpc = vi.fn();
const signInWithPassword = vi.fn();
const query = {
  select: () => query,
  eq:     () => query,
  order:  () => query,
  range,
};
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ from: () => query, rpc, auth: { signInWithPassword } }),
}));
vi.stubEnv('VITE_SUPABASE_URL', 'http://localhost:54321');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
vi.stubGlobal('localStorage', { setItem: vi.fn(), removeItem: vi.fn(), getItem: vi.fn(() => null) });

const { supabaseService } = await import('@/services/supabase.service');

const profileRow = {
  id: 'u1', username: 'maosuarez', display_name: 'Mao', avatar_url: null, country_code: null,
  bio: null, rating: 1035, created_at: '2026-09-01T00:00:00Z', updated_at: '2026-09-01T00:00:00Z',
};
const statsRow = {
  user_id: 'u1', total_matches: 4, wins: 3, losses: 1, draws: 0, win_streak: 1, best_win_streak: 2,
  total_moves: 160, average_move_time_ms: 2000, last_match_at: '2026-09-04T10:00:00Z',
  updated_at: '2026-09-04T10:00:00Z',
};

beforeEach(() => {
  range.mockReset();
  rpc.mockReset();
  signInWithPassword.mockReset();
});

describe('supabaseService.stats.getGlobalRanking', () => {
  it('reads stats from an array-wrapped user_stats join', async () => {
    range.mockResolvedValue({ data: [{ ...profileRow, user_stats: [statsRow] }], error: null });

    const [entry] = await supabaseService.stats.getGlobalRanking(10);

    expect(entry.rank).toBe(1);
    expect(entry.profile.rating).toBe(1035);
    expect(entry.stats).toMatchObject({ userId: 'u1', totalMatches: 4, wins: 3, losses: 1 });
  });

  it('reads stats from a single-object user_stats join', async () => {
    range.mockResolvedValue({ data: [{ ...profileRow, user_stats: statsRow }], error: null });

    const [entry] = await supabaseService.stats.getGlobalRanking(10);

    expect(entry.stats).toMatchObject({ wins: 3, lastMatchAt: '2026-09-04T10:00:00Z' });
  });

  it.each([
    ['null', null],
    ['an empty array', []],
    ['missing', undefined],
  ])('defaults to zeroed stats when user_stats is %s', async (_label, userStats) => {
    range.mockResolvedValue({ data: [{ ...profileRow, user_stats: userStats }], error: null });

    const [entry] = await supabaseService.stats.getGlobalRanking(10);

    expect(entry.profile.username).toBe('maosuarez');
    expect(entry.stats).toMatchObject({ userId: 'u1', totalMatches: 0, wins: 0, lastMatchAt: null });
  });

  it('offsets ranks by the requested page offset', async () => {
    range.mockResolvedValue({ data: [{ ...profileRow, user_stats: null }, { ...profileRow, id: 'u2', user_stats: null }], error: null });

    const entries = await supabaseService.stats.getGlobalRanking(10, 20);

    expect(entries.map((e) => e.rank)).toEqual([21, 22]);
  });
});

describe('supabaseService.auth.signIn', () => {
  const session = { access_token: 'a', refresh_token: 'r', expires_at: 1, user: { id: 'u1', email: 'mao@x.com', is_anonymous: false } };

  it('signs in with an email directly, without an RPC lookup', async () => {
    signInWithPassword.mockResolvedValue({ data: { session }, error: null });

    await supabaseService.auth.signIn(' mao@x.com ', 'pw');

    expect(rpc).not.toHaveBeenCalled();
    expect(signInWithPassword).toHaveBeenCalledWith({ email: 'mao@x.com', password: 'pw' });
  });

  it('resolves a username to its email before signing in', async () => {
    rpc.mockResolvedValue({ data: 'mao@x.com', error: null });
    signInWithPassword.mockResolvedValue({ data: { session }, error: null });

    await supabaseService.auth.signIn('maosuarez', 'pw');

    expect(rpc).toHaveBeenCalledWith('get_email_for_credentials', { p_username: 'maosuarez', p_password: 'pw' });
    expect(signInWithPassword).toHaveBeenCalledWith({ email: 'mao@x.com', password: 'pw' });
  });

  it('rejects an unknown username or wrong password as invalid credentials', async () => {
    rpc.mockResolvedValue({ data: null, error: null });

    await expect(supabaseService.auth.signIn('nobody', 'pw')).rejects.toMatchObject({ code: 'invalid_credentials' });
    expect(signInWithPassword).not.toHaveBeenCalled();
  });
});
