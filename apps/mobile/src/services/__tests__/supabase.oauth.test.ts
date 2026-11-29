const mockMain = { setSession: jest.fn(), linkIdentity: jest.fn() };
const mockPkce = { signInWithOAuth: jest.fn(), exchangeCodeForSession: jest.fn() };
jest.mock('@supabase/supabase-js', () => ({
  createClient: (_u: string, _k: string, opts?: { auth?: { flowType?: string } }) =>
    ({ auth: opts?.auth?.flowType === 'pkce' ? mockPkce : mockMain }),
}));
const mockOpenAuthSession = jest.fn();
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: (...a: unknown[]) => mockOpenAuthSession(...a) }));
jest.mock('expo-crypto', () => ({ randomUUID: () => '00000000-0000-4000-8000-000000000000' }));
jest.mock('expo-auth-session', () => ({ makeRedirectUri: () => 'tricki://auth/callback' }));

process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://localhost:54321';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { supabaseService } = require('../supabase.service') as typeof import('../supabase.service');

const session = {
  access_token: 'at', refresh_token: 'rt', expires_at: 99,
  user: { id: 'u1', email: 'a@example.com', is_anonymous: false },
};

beforeEach(() => jest.clearAllMocks());

describe('mobile supabaseService.auth OAuth', () => {
  it('signs in through the auth session and installs the session', async () => {
    mockPkce.signInWithOAuth.mockResolvedValue({ data: { url: 'https://provider/authorize' }, error: null });
    mockOpenAuthSession.mockResolvedValue({ type: 'success', url: 'tricki://auth/callback?code=abc' });
    mockPkce.exchangeCodeForSession.mockResolvedValue({ data: { session }, error: null });
    mockMain.setSession.mockResolvedValue({ data: { session }, error: null });

    await expect(supabaseService.auth.signInWithOAuth('google')).resolves.toBe('signed_in');
    expect(mockPkce.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'tricki://auth/callback', skipBrowserRedirect: true },
    });
    expect(mockOpenAuthSession).toHaveBeenCalledWith('https://provider/authorize', 'tricki://auth/callback');
    expect(mockPkce.exchangeCodeForSession).toHaveBeenCalledWith('abc');
    expect(mockMain.setSession).toHaveBeenCalledWith({ access_token: 'at', refresh_token: 'rt' });
  });

  it.each(['cancel', 'dismiss'])('resolves cancelled without a session on %s', async (type) => {
    mockPkce.signInWithOAuth.mockResolvedValue({ data: { url: 'https://provider/authorize' }, error: null });
    mockOpenAuthSession.mockResolvedValue({ type });

    await expect(supabaseService.auth.signInWithOAuth('github')).resolves.toBe('cancelled');
    expect(mockPkce.exchangeCodeForSession).not.toHaveBeenCalled();
    expect(mockMain.setSession).not.toHaveBeenCalled();
  });

  it('rejects an invalid callback without installing a session', async () => {
    mockPkce.signInWithOAuth.mockResolvedValue({ data: { url: 'https://provider/authorize' }, error: null });
    mockOpenAuthSession.mockResolvedValue({ type: 'success', url: 'tricki://auth/callback' });

    await expect(supabaseService.auth.signInWithOAuth('github')).rejects.toMatchObject({ code: 'invalid_callback' });
    expect(mockMain.setSession).not.toHaveBeenCalled();
  });

  it('rejects a replayed code', async () => {
    mockPkce.signInWithOAuth.mockResolvedValue({ data: { url: 'https://provider/authorize' }, error: null });
    mockOpenAuthSession.mockResolvedValue({ type: 'success', url: 'tricki://auth/callback?code=used' });
    mockPkce.exchangeCodeForSession.mockResolvedValue({ data: { session: null }, error: { code: 'flow_state_not_found', message: 'x' } });

    await expect(supabaseService.auth.signInWithOAuth('google')).rejects.toMatchObject({ code: 'flow_state_not_found' });
  });

  it('maps a provider error', async () => {
    mockPkce.signInWithOAuth.mockResolvedValue({ data: { url: null }, error: { code: 'provider_disabled', message: 'x' } });

    await expect(supabaseService.auth.signInWithOAuth('google')).rejects.toMatchObject({ code: 'provider_disabled' });
    expect(mockOpenAuthSession).not.toHaveBeenCalled();
  });
});
