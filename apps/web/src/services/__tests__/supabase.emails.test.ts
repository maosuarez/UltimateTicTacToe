import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const auth = { resend: vi.fn(), resetPasswordForEmail: vi.fn() };
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth }) }));
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost:54321');
vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon-key');

const { supabaseService } = await import('@/services/supabase.service');

const named = (name: string, code?: string): Error => Object.assign(new Error('x'), { name, code });

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { vi.restoreAllMocks(); });

describe.each([
  ['resendConfirmation', auth.resend],
  ['resetPasswordForEmail', auth.resetPasswordForEmail],
] as const)('supabaseService.auth.%s', (method, mock) => {
  it('answers the same for unknown, registered and rate-limited addresses', async () => {
    for (const error of [null, named('AuthApiError', 'over_email_send_rate_limit'), named('AuthApiError', 'unexpected_failure')]) {
      mock.mockResolvedValue({ error });
      await expect(supabaseService.auth[method]('a@x.com')).resolves.toBeUndefined();
    }
  });

  it('rejects when the server is unreachable', async () => {
    mock.mockResolvedValue({ error: named('AuthRetryableFetchError') });
    await expect(supabaseService.auth[method]('a@x.com')).rejects.toMatchObject({ message: 'x' });
  });
});

it('resendConfirmation points the new link to /confirmed', async () => {
  auth.resend.mockResolvedValue({ error: null });
  await supabaseService.auth.resendConfirmation('a@x.com');
  expect(auth.resend).toHaveBeenCalledWith({
    type: 'signup', email: 'a@x.com', options: { emailRedirectTo: `${window.location.origin}/confirmed` },
  });
});
