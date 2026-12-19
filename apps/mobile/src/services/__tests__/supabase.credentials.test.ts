const mockAuth = { signInWithPassword: jest.fn(), signUp: jest.fn(), resetPasswordForEmail: jest.fn() };
const mockRpc = jest.fn();
jest.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: mockAuth, rpc: mockRpc }) }));
jest.mock('expo-web-browser', () => ({}));
jest.mock('expo-crypto', () => ({ randomUUID: () => '00000000-0000-4000-8000-000000000000' }));
jest.mock('expo-auth-session', () => ({ makeRedirectUri: () => 'tricki://auth/callback' }));

process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://localhost:54321';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
process.env.EXPO_PUBLIC_WEB_APP_URL = 'https://app.example.com/';

type Service = typeof import('../supabase.service');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { supabaseService, isPasswordResetAvailable } = require('../supabase.service') as Service;

const session = { access_token: 'at', refresh_token: 'rt', expires_at: 99, user: { id: 'u1', email: 'ann@example.com', is_anonymous: false } };

beforeEach(() => jest.resetAllMocks());

describe('sign-in with an email or a username', () => {
  it('uses an email as it is, without a lookup', async () => {
    mockAuth.signInWithPassword.mockResolvedValue({ data: { session }, error: null });
    await supabaseService.auth.signIn(' ann@example.com ', 'secret-1');
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockAuth.signInWithPassword).toHaveBeenCalledWith({ email: 'ann@example.com', password: 'secret-1' });
  });

  it('resolves a username through get_email_for_credentials', async () => {
    mockRpc.mockResolvedValue({ data: 'ann@example.com', error: null });
    mockAuth.signInWithPassword.mockResolvedValue({ data: { session }, error: null });
    await supabaseService.auth.signIn('ann_x', 'secret-1');
    expect(mockRpc).toHaveBeenCalledWith('get_email_for_credentials', { p_username: 'ann_x', p_password: 'secret-1' });
    expect(mockAuth.signInWithPassword).toHaveBeenCalledWith({ email: 'ann@example.com', password: 'secret-1' });
  });

  it('answers an unknown username or a wrong password with the same error', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    const unknown = await supabaseService.auth.signIn('nobody', 'secret-1').catch((e: unknown) => e);
    mockAuth.signInWithPassword.mockResolvedValue({ data: { session: null }, error: { code: 'invalid_credentials', message: 'Invalid login credentials' } });
    const wrong = await supabaseService.auth.signIn('ann@example.com', 'bad-pass').catch((e: unknown) => e);
    expect(unknown).toMatchObject({ code: 'invalid_credentials', message: 'Invalid login credentials' });
    expect(wrong).toMatchObject({ code: 'invalid_credentials', message: 'Invalid login credentials' });
    expect(mockAuth.signInWithPassword).toHaveBeenCalledTimes(1);
  });
});

describe('password reset request', () => {
  it('sends the link to the web reset page', async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    await supabaseService.auth.resetPasswordForEmail('ann@example.com');
    expect(mockAuth.resetPasswordForEmail).toHaveBeenCalledWith('ann@example.com', { redirectTo: 'https://app.example.com/reset-password' });
  });

  it('does not reveal registered addresses: a rejection resolves like a success', async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ data: null, error: { name: 'AuthApiError', message: 'rate limit', code: 'over_email_send_rate_limit' } });
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await expect(supabaseService.auth.resetPasswordForEmail('ann@example.com')).resolves.toBeUndefined();
  });

  it('reports an unreachable server', async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ data: null, error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch' } });
    await expect(supabaseService.auth.resetPasswordForEmail('ann@example.com')).rejects.toMatchObject({ message: 'Failed to fetch' });
  });

  it('is unavailable without the web app URL', () => {
    expect(isPasswordResetAvailable()).toBe(true);
    delete process.env.EXPO_PUBLIC_WEB_APP_URL;
    let other: Service | undefined;
    jest.isolateModules(() => { other = require('../supabase.service') as Service; });
    expect(other?.isPasswordResetAvailable()).toBe(false);
    return expect(other?.supabaseService.auth.resetPasswordForEmail('ann@example.com')).rejects.toMatchObject({ code: 'RESET_UNAVAILABLE' });
  });
});

describe('sign-up with a name someone just took', () => {
  it.each([
    [{ code: '23505', message: 'duplicate key value violates unique constraint "profiles_username_key"' }],
    [{ code: 'unexpected_failure', message: 'Database error saving new user' }],
  ])('reports it as taken for %j', async (error) => {
    mockAuth.signUp.mockResolvedValue({ data: { session: null }, error });
    await expect(supabaseService.auth.signUp('a@b.co', 'secret-1', 'ann')).rejects.toMatchObject({ code: 'username_taken', message: 'Username is already taken' });
  });

  it('keeps other failures as they are', async () => {
    mockAuth.signUp.mockResolvedValue({ data: { session: null }, error: { code: 'user_already_exists', message: 'User already registered' } });
    await expect(supabaseService.auth.signUp('a@b.co', 'secret-1', 'ann')).rejects.toMatchObject({ code: 'user_already_exists' });
  });
});
