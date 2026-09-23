// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

const listUsers = vi.fn();
const downloadMetrics = vi.fn();
const fetchReleaseDownloads = vi.fn();
vi.mock('@/services/supabase.service', () => ({
  supabaseService: {
    admin: {
      listUsers: (...a: unknown[]) => listUsers(...a),
      downloadMetrics: () => downloadMetrics(),
    },
  },
}));
vi.mock('@/services/githubReleases.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/githubReleases.service')>();
  return { ...actual, fetchReleaseDownloads: (...a: unknown[]) => fetchReleaseDownloads(...a) };
});

import { useAdminStore } from '@/stores/adminStore';
import { useUserStore } from '@/stores/userStore';
import { useAdminUsers } from '@/hooks/useAdminUsers';
import { useAdminDownloads } from '@/hooks/useAdminDownloads';

const session = { userId: 'u', email: '', accessToken: 'jwt', refreshToken: '', expiresAt: 0, isAnonymous: false };

beforeEach(() => {
  vi.resetAllMocks();
  useAdminStore.getState().reset();
  useUserStore.setState({ session });
  listUsers.mockResolvedValue({ rows: [], total: 120 });
});
afterEach(cleanup);

describe('useAdminUsers', () => {
  it('loads the first page of registered users', async () => {
    const { result } = renderHook(() => useAdminUsers());

    await waitFor(() => expect(result.current.page?.total).toBe(120));
    expect(listUsers).toHaveBeenCalledWith({ search: '', includeGuests: false, limit: 50, offset: 0 });
    expect(result.current.pageCount).toBe(3);
  });

  it('pages forward and back within bounds', async () => {
    const { result } = renderHook(() => useAdminUsers());
    await waitFor(() => expect(result.current.pageCount).toBe(3));

    act(() => result.current.nextPage());
    await waitFor(() => expect(listUsers).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 50 })));
    act(() => result.current.nextPage());
    act(() => result.current.nextPage());
    await waitFor(() => expect(result.current.pageIndex).toBe(2));
    act(() => result.current.prevPage());
    expect(result.current.pageIndex).toBe(1);
  });

  it('resets to the first page when the search or guest filter changes', async () => {
    const { result } = renderHook(() => useAdminUsers());
    await waitFor(() => expect(result.current.pageCount).toBe(3));
    act(() => result.current.nextPage());

    act(() => result.current.setSearch('ma'));
    await waitFor(() => expect(listUsers).toHaveBeenLastCalledWith({ search: 'ma', includeGuests: false, limit: 50, offset: 0 }));

    act(() => result.current.setIncludeGuests(true));
    await waitFor(() => expect(listUsers).toHaveBeenLastCalledWith({ search: 'ma', includeGuests: true, limit: 50, offset: 0 }));
  });
});

describe('useAdminDownloads', () => {
  it('loads click metrics and GitHub counts with the session token', async () => {
    downloadMetrics.mockResolvedValue({ total: 12, last30d: 5, byPlatform: {} });
    fetchReleaseDownloads.mockResolvedValue([
      { tag: 'v2', name: 'v2', publishedAt: null, assets: [], total: 30 },
      { tag: 'v1', name: 'v1', publishedAt: null, assets: [], total: 10 },
    ]);

    const { result } = renderHook(() => useAdminDownloads());

    await waitFor(() => expect(result.current.githubTotal).toBe(40));
    expect(fetchReleaseDownloads).toHaveBeenCalledWith('jwt');
    expect(result.current.clicks?.total).toBe(12);
  });

  it('tolerates a GitHub failure', async () => {
    downloadMetrics.mockResolvedValue({ total: 12, last30d: 5, byPlatform: {} });
    fetchReleaseDownloads.mockRejectedValue(new Error('403'));

    const { result } = renderHook(() => useAdminDownloads());

    await waitFor(() => expect(result.current.githubUnavailable).toBe(true));
    expect(result.current.clicks?.total).toBe(12);
    expect(result.current.githubTotal).toBeNull();
    expect(result.current.error).toBeNull();
  });
});
