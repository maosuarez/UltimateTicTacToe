import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchReleaseDownloads, totalReleaseDownloads } from '@/services/githubReleases.service';

const release = { tag: 'v0.5.5', name: 'v0.5.5', publishedAt: '2026-09-01T00:00:00Z', total: 40, assets: [{ name: 'a.zip', downloads: 40 }] };

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchReleaseDownloads', () => {
  it('calls the admin route with the bearer token and maps releases', async () => {
    const fetchMock = mockFetch(200, { releases: [release] });

    const result = await fetchReleaseDownloads('jwt');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/admin\/release-downloads$/),
      { headers: { Authorization: 'Bearer jwt' } },
    );
    expect(result).toEqual([release]);
    expect(totalReleaseDownloads(result)).toBe(40);
  });

  it('rejects on an HTTP error (e.g. NOT_ADMIN or GitHub down)', async () => {
    mockFetch(403, { error: 'NOT_ADMIN' });

    await expect(fetchReleaseDownloads('jwt')).rejects.toThrow('403');
  });

  it('rejects on a network error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(fetchReleaseDownloads('jwt')).rejects.toThrow('Failed to fetch');
  });

  it('rejects an unexpected payload', async () => {
    mockFetch(200, { releases: [{ tag: 1 }] });

    await expect(fetchReleaseDownloads('jwt')).rejects.toThrow('unexpected payload');
  });
});
