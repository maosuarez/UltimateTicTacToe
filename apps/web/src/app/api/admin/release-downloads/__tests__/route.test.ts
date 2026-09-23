import { beforeEach, describe, expect, it, vi } from 'vitest';

const isAdminWithToken = vi.fn();
const listReleases = vi.fn();
vi.mock('@/services/supabase.service', () => ({ supabaseService: { admin: { isAdminWithToken } } }));
vi.mock('@/services/github.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/github.service')>();
  return { ...actual, listReleases };
});

const { GET, OPTIONS } = await import('../route');

const req = (headers: Record<string, string> = {}) =>
  new Request('http://localhost/api/admin/release-downloads', { headers });

beforeEach(() => {
  isAdminWithToken.mockReset();
  listReleases.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('GET /api/admin/release-downloads', () => {
  it('rejects a request without a bearer token', async () => {
    const res = await GET(req());

    expect(res.status).toBe(401);
    expect(isAdminWithToken).not.toHaveBeenCalled();
  });

  it('rejects a non-admin caller without touching GitHub', async () => {
    isAdminWithToken.mockResolvedValue(false);

    const res = await GET(req({ authorization: 'Bearer jwt' }));

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'NOT_ADMIN' });
    expect(listReleases).not.toHaveBeenCalled();
  });

  it('returns summed release downloads to an admin', async () => {
    isAdminWithToken.mockResolvedValue(true);
    listReleases.mockResolvedValue([{
      tag_name: 'v1', name: 'v1', html_url: '', published_at: '2026-09-01T00:00:00Z', body: null,
      assets: [{ id: 1, name: 'a.zip', size: 1, download_count: 40 }],
    }]);

    const res = await GET(req({ authorization: 'Bearer jwt', origin: 'tauri://localhost' }));

    expect(isAdminWithToken).toHaveBeenCalledWith('jwt');
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe('tauri://localhost');
    expect((await res.json()).releases[0]).toMatchObject({ tag: 'v1', total: 40 });
  });

  it('answers 502 when GitHub fails', async () => {
    isAdminWithToken.mockResolvedValue(true);
    listReleases.mockRejectedValue(new Error('rate limited'));

    const res = await GET(req({ authorization: 'Bearer jwt' }));

    expect(res.status).toBe(502);
  });
});

describe('OPTIONS /api/admin/release-downloads', () => {
  it('allows desktop origins only', () => {
    expect(OPTIONS(req({ origin: 'tauri://localhost' })).headers.get('access-control-allow-origin')).toBe('tauri://localhost');
    expect(OPTIONS(req({ origin: 'https://evil.example' })).headers.get('access-control-allow-origin')).toBeNull();
  });
});
