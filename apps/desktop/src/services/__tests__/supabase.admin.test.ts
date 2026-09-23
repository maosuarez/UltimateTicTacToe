import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ rpc }) }));
vi.stubEnv('VITE_SUPABASE_URL', 'http://localhost:54321');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');

const { supabaseService } = await import('@/services/supabase.service');

const NOT_ADMIN = { code: 'P0001', message: 'NOT_ADMIN', details: null, hint: null };
const count = (total: number, last30d: number) => ({ total, last_30d: last30d });

beforeEach(() => {
  rpc.mockReset();
});

describe('supabaseService.admin.isAdmin', () => {
  it('returns the boolean from is_admin', async () => {
    rpc.mockResolvedValue({ data: true, error: null });

    await expect(supabaseService.admin.isAdmin()).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledWith('is_admin');
  });

  it('rejects a non-boolean payload', async () => {
    rpc.mockResolvedValue({ data: 'yes', error: null });

    await expect(supabaseService.admin.isAdmin()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });
});

describe('supabaseService.admin.usageMetrics', () => {
  it('maps the snake_case payload', async () => {
    rpc.mockResolvedValue({
      data: {
        registered_users: count(10, 2), guest_users: count(4, 1), finished_matches: count(200, 30),
        registered_models: count(7, 3), tournament_results: count(2, 0), online_tournaments: count(1, 1),
      },
      error: null,
    });

    const metrics = await supabaseService.admin.usageMetrics();

    expect(rpc).toHaveBeenCalledWith('admin_usage_metrics');
    expect(metrics).toEqual({
      registeredUsers: { total: 10, last30d: 2 }, guestUsers: { total: 4, last30d: 1 },
      finishedMatches: { total: 200, last30d: 30 }, registeredModels: { total: 7, last30d: 3 },
      tournamentResults: { total: 2, last30d: 0 }, onlineTournaments: { total: 1, last30d: 1 },
    });
  });

  it('maps NOT_ADMIN to an error whose code and message are NOT_ADMIN', async () => {
    rpc.mockResolvedValue({ data: null, error: NOT_ADMIN });

    await expect(supabaseService.admin.usageMetrics()).rejects.toEqual({ ...NOT_ADMIN, code: 'NOT_ADMIN' });
  });

  it('rejects a payload with a missing counter', async () => {
    rpc.mockResolvedValue({ data: { registered_users: count(1, 1) }, error: null });

    await expect(supabaseService.admin.usageMetrics()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });
});

describe('supabaseService.admin.listUsers', () => {
  const row = {
    user_id: 'u1', username: 'maosuarez', display_name: 'Mao', created_at: '2026-09-18T00:00:00Z',
    rating: 1035, matches_played: 13, models_registered: 1,
  };

  it('sends the trimmed search and maps rows', async () => {
    rpc.mockResolvedValue({ data: { rows: [row], total: 1 }, error: null });

    const page = await supabaseService.admin.listUsers({ search: ' ma ', includeGuests: true, limit: 50, offset: 0 });

    expect(rpc).toHaveBeenCalledWith('admin_list_users', {
      p_search: 'ma', p_include_guests: true, p_limit: 50, p_offset: 0,
    });
    expect(page).toEqual({
      total: 1,
      rows: [{
        userId: 'u1', username: 'maosuarez', displayName: 'Mao', createdAt: '2026-09-18T00:00:00Z',
        rating: 1035, matchesPlayed: 13, modelsRegistered: 1,
      }],
    });
  });

  it('caps p_limit at 50 and clamps a negative offset', async () => {
    rpc.mockResolvedValue({ data: { rows: [], total: 0 }, error: null });

    await supabaseService.admin.listUsers({ search: '', includeGuests: false, limit: 500, offset: -10 });

    expect(rpc).toHaveBeenCalledWith('admin_list_users', expect.objectContaining({ p_limit: 50, p_offset: 0 }));
  });

  it('maps a null display name', async () => {
    rpc.mockResolvedValue({ data: { rows: [{ ...row, display_name: null }], total: 1 }, error: null });

    const page = await supabaseService.admin.listUsers({ search: '', includeGuests: false, limit: 50, offset: 0 });

    expect(page.rows[0].displayName).toBeNull();
  });

  it('maps NOT_ADMIN', async () => {
    rpc.mockResolvedValue({ data: null, error: NOT_ADMIN });

    await expect(
      supabaseService.admin.listUsers({ search: '', includeGuests: false, limit: 50, offset: 0 }),
    ).rejects.toMatchObject({ code: 'NOT_ADMIN', message: 'NOT_ADMIN' });
  });
});

describe('supabaseService.admin.downloadMetrics', () => {
  it('maps totals and the platform breakdown', async () => {
    rpc.mockResolvedValue({
      data: { total: 12, last_30d: 5, by_platform: { windows: count(8, 3), macos: count(3, 1), linux: count(1, 1) } },
      error: null,
    });

    await expect(supabaseService.admin.downloadMetrics()).resolves.toEqual({
      total: 12, last30d: 5,
      byPlatform: { windows: { total: 8, last30d: 3 }, macos: { total: 3, last30d: 1 }, linux: { total: 1, last30d: 1 } },
    });
  });

  it('maps a network failure to a normalised error', async () => {
    rpc.mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')));

    await expect(supabaseService.admin.downloadMetrics()).rejects.toEqual({
      code: 'UNKNOWN', message: 'Failed to fetch', details: null, hint: null,
    });
  });
});
