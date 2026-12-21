import { beforeEach, describe, expect, it, vi } from 'vitest';

const isAdmin = vi.fn();
const usageMetrics = vi.fn();
const listUsers = vi.fn();
const downloadMetrics = vi.fn();
const fetchReleaseDownloads = vi.fn();
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    admin: {
      isAdmin: () => isAdmin(),
      usageMetrics: () => usageMetrics(),
      listUsers: (...a: unknown[]) => listUsers(...a),
      downloadMetrics: () => downloadMetrics(),
    },
  },
}));
vi.mock('@/services/githubReleases.service', () => ({
  fetchReleaseDownloads: (...a: unknown[]) => fetchReleaseDownloads(...a),
}));

import { useAdminStore } from '@/stores/adminStore';

const store = () => useAdminStore.getState();
const NOT_ADMIN = { code: 'NOT_ADMIN', message: 'NOT_ADMIN', details: null, hint: null };

beforeEach(() => {
  vi.resetAllMocks();
  store().reset();
});

describe('adminStore.refreshIsAdmin', () => {
  it('is true for an admin', async () => {
    isAdmin.mockResolvedValue(true);

    await store().refreshIsAdmin('u-admin', false);

    expect(store().isAdmin).toBe(true);
    expect(store().checkedUserId).toBe('u-admin');
  });

  it('is false for a non-admin', async () => {
    isAdmin.mockResolvedValue(false);

    await store().refreshIsAdmin('u1', false);

    expect(store().isAdmin).toBe(false);
  });

  it('is false for a guest without asking the server', async () => {
    await store().refreshIsAdmin('guest', true);

    expect(store().isAdmin).toBe(false);
    expect(isAdmin).not.toHaveBeenCalled();
  });

  it('resets to null when signed out', async () => {
    isAdmin.mockResolvedValue(true);
    await store().refreshIsAdmin('u-admin', false);

    await store().refreshIsAdmin(null, false);

    expect(store().isAdmin).toBeNull();
    expect(store().checkedUserId).toBeNull();
  });

  it('is false when the RPC fails', async () => {
    isAdmin.mockRejectedValue(new Error('offline'));

    await store().refreshIsAdmin('u1', false);

    expect(store().isAdmin).toBe(false);
  });

  it('ignores a stale answer after the user changed', async () => {
    let resolveFirst: (v: boolean) => void = () => {};
    isAdmin.mockReturnValueOnce(new Promise<boolean>((r) => { resolveFirst = r; })).mockResolvedValueOnce(false);

    const first = store().refreshIsAdmin('u-admin', false);
    await store().refreshIsAdmin('u2', false);
    resolveFirst(true);
    await first;

    expect(store().checkedUserId).toBe('u2');
    expect(store().isAdmin).toBe(false);
  });

  it('clears loaded admin data when the user changes', async () => {
    usageMetrics.mockResolvedValue({ registeredUsers: { total: 1, last30d: 1 } });
    isAdmin.mockResolvedValue(true);
    await store().refreshIsAdmin('u-admin', false);
    await store().loadUsage();

    await store().refreshIsAdmin('u2', false);

    expect(store().usage).toBeNull();
  });
});

describe('adminStore loaders', () => {
  it('stores the NOT_ADMIN key as usageError', async () => {
    usageMetrics.mockRejectedValue(NOT_ADMIN);

    await store().loadUsage();

    expect(store().usageError).toBe('errors.admin.notAdmin');
    expect(store().usage).toBeNull();
  });

  it('keeps only the latest users response', async () => {
    let resolveOld: (v: unknown) => void = () => {};
    listUsers
      .mockReturnValueOnce(new Promise((r) => { resolveOld = r; }))
      .mockResolvedValueOnce({ rows: [], total: 2 });

    const old = store().loadUsers({ search: 'm', includeGuests: false, limit: 50, offset: 0 });
    await store().loadUsers({ search: 'ma', includeGuests: false, limit: 50, offset: 0 });
    resolveOld({ rows: [], total: 99 });
    await old;

    expect(store().users?.total).toBe(2);
  });

  it('tolerates a GitHub failure and still shows click metrics', async () => {
    downloadMetrics.mockResolvedValue({ total: 12, last30d: 5, byPlatform: {} });
    fetchReleaseDownloads.mockRejectedValue(new Error('502'));

    await store().loadDownloads('jwt');

    expect(fetchReleaseDownloads).toHaveBeenCalledWith('jwt');
    expect(store().downloads?.total).toBe(12);
    expect(store().githubUnavailable).toBe(true);
    expect(store().downloadsError).toBeNull();
  });

  it('stores both download sources on success', async () => {
    downloadMetrics.mockResolvedValue({ total: 0, last30d: 0, byPlatform: {} });
    fetchReleaseDownloads.mockResolvedValue([{ tag: 'v1', name: 'v1', publishedAt: null, assets: [], total: 40 }]);

    await store().loadDownloads('jwt');

    expect(store().github?.[0].total).toBe(40);
    expect(store().githubUnavailable).toBe(false);
  });
});
