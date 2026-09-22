import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ rpc }) }));
vi.stubEnv('VITE_SUPABASE_URL', 'http://localhost:54321');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');

const { supabaseService } = await import('@/services/supabase.service');

beforeEach(() => {
  rpc.mockReset();
});

describe('supabaseService.models.registerModel', () => {
  it('calls register_ai_model with the exact IR string and name and maps the result', async () => {
    rpc.mockResolvedValue({ data: { model_hash: 'ab'.repeat(32), registered_at: '2026-09-21T10:00:00Z' }, error: null });

    const result = await supabaseService.models.registerModel('{"name":"M"}', 'M');

    expect(rpc).toHaveBeenCalledWith('register_ai_model', { p_ir_json: '{"name":"M"}', p_name: 'M' });
    expect(result).toEqual({ modelHash: 'ab'.repeat(32), registeredAt: '2026-09-21T10:00:00Z' });
  });

  it('rejects with a normalised SupabaseError carrying the RPC error code as message', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'P0001', message: 'SIGNER_MISMATCH', details: null, hint: null } });

    await expect(supabaseService.models.registerModel('{}', 'M')).rejects.toEqual({
      code: 'P0001', message: 'SIGNER_MISMATCH', details: null, hint: null,
    });
  });

  it('rejects an unexpected payload instead of returning garbage', async () => {
    rpc.mockResolvedValue({ data: { model_hash: 42 }, error: null });

    await expect(supabaseService.models.registerModel('{}', 'M')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('rejects on a network failure with a normalised SupabaseError', async () => {
    rpc.mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')));

    const caught = await supabaseService.models.registerModel('{}', 'M').catch((err: unknown) => err);

    expect(caught).toEqual({ code: 'UNKNOWN', message: 'Failed to fetch', details: null, hint: null });
  });
});
