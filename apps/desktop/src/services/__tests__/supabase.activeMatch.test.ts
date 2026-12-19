import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
const maybeSingle = vi.fn();
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    rpc,
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
    auth: { signInWithPassword: vi.fn() },
  }),
}));
vi.stubEnv('VITE_SUPABASE_URL', 'http://localhost:54321');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
vi.stubGlobal('localStorage', { setItem: vi.fn(), removeItem: vi.fn(), getItem: vi.fn(() => null) });

const { supabaseService } = await import('@/services/supabase.service');

const active = { id: 'm1', playerXId: 'a', playerOId: 'b', playerXName: 'A', playerOName: 'B', currentTurn: 'x',
  timeRemainingX: 300, timeRemainingO: 300, lastTurnStartedAt: '2026-12-18T00:00:00Z', moveCount: 0, moves: [] };
const row = { id: 'm1', mode: 'online', player_x_id: 'a', player_o_id: 'b', player_x_name: 'A', player_o_name: 'B', result: 'x_wins',
  total_moves: 9, duration_seconds: 60, rating_change_x: 0, rating_change_o: 0, started_at: 's', ended_at: 'e', created_at: 'c' };

beforeEach(() => { rpc.mockReset(); maybeSingle.mockReset(); });

describe('rated value in service mappers', () => {
  it.each([[false, false], [true, true], [undefined, true], ['no', true]])('resumes isRated=%s as %s', async (stored, expected) => {
    rpc.mockResolvedValue({ data: { ...active, isRated: stored }, error: null });
    expect((await supabaseService.matches.getActiveMatch())?.isRated).toBe(expected);
  });

  it.each([[false, false], [undefined, true]])('reads a stored match with is_rated=%s as %s', async (stored, expected) => {
    maybeSingle.mockResolvedValue({ data: { ...row, is_rated: stored }, error: null });
    expect((await supabaseService.matches.findMatch('m1'))?.isRated).toBe(expected);
  });

  it('passes the choice to start_online_match and rates by default', async () => {
    rpc.mockResolvedValue({ error: null });
    const base = { matchId: 'm1', opponentId: 'b', mySide: 'X' as const, myName: 'A', opponentName: 'B', timeControl: { unlimited: true as const } };
    await supabaseService.matches.startOnlineMatch({ ...base, isRated: false });
    await supabaseService.matches.startOnlineMatch(base);
    expect(rpc.mock.calls.map(([, args]) => (args as { p_is_rated: boolean }).p_is_rated)).toEqual([false, true]);
  });
});
