import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ rpc }) }));
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost:54321');
vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon-key');

const { supabaseService } = await import('@/services/supabase.service');

beforeEach(() => {
  rpc.mockReset();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('supabaseService.downloads.record', () => {
  it('calls record_download_event with platform, asset and tag', async () => {
    rpc.mockResolvedValue({ data: null, error: null });

    await supabaseService.downloads.record('windows', 'App_0.5.5_x64-setup.zip', 'v0.5.5');

    expect(rpc).toHaveBeenCalledWith('record_download_event', {
      p_platform: 'windows', p_asset_name: 'App_0.5.5_x64-setup.zip', p_release_tag: 'v0.5.5',
    });
  });

  it('does not throw when the RPC rejects', async () => {
    rpc.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(supabaseService.downloads.record('linux', 'a.AppImage', 'v1')).resolves.toBeUndefined();
  });

  it('does not throw when the RPC returns an error', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'INVALID_DOWNLOAD_EVENT' } });

    await expect(supabaseService.downloads.record('macos', 'a.dmg', 'v1')).resolves.toBeUndefined();
  });
});

describe('supabaseService.admin.isAdminWithToken', () => {
  it('is true only when is_admin returns true', async () => {
    rpc.mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ data: false, error: null });

    await expect(supabaseService.admin.isAdminWithToken('jwt')).resolves.toBe(true);
    await expect(supabaseService.admin.isAdminWithToken('jwt')).resolves.toBe(false);
    expect(rpc).toHaveBeenCalledWith('is_admin');
  });

  it('is false on an RPC error, a rejection or an empty token', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'x' } }).mockRejectedValueOnce(new Error('down'));

    await expect(supabaseService.admin.isAdminWithToken('jwt')).resolves.toBe(false);
    await expect(supabaseService.admin.isAdminWithToken('jwt')).resolves.toBe(false);
    await expect(supabaseService.admin.isAdminWithToken('')).resolves.toBe(false);
  });
});
