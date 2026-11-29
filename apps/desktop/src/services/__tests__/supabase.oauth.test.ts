// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const main = { setSession: vi.fn(), linkIdentity: vi.fn() };
const pkce = { signInWithOAuth: vi.fn(), exchangeCodeForSession: vi.fn() };
vi.mock('@supabase/supabase-js', () => ({
  createClient: (_u: string, _k: string, opts?: { auth?: { flowType?: string } }) =>
    ({ auth: opts?.auth?.flowType === 'pkce' ? pkce : main }),
}));

// Deep link: the test pushes callback URLs through `emit`.
let deepLinkHandler: ((urls: string[]) => void) | null = null;
const unlisten = vi.fn();
vi.mock('@tauri-apps/plugin-deep-link', () => ({
  onOpenUrl: vi.fn(async (h: (urls: string[]) => void) => { deepLinkHandler = h; return unlisten; }),
}));
const openUrl = vi.fn(async (_url: string) => {});
vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: (url: string) => openUrl(url) }));
vi.stubEnv('VITE_SUPABASE_URL', 'http://localhost:54321');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');

const { supabaseService } = await import('@/services/supabase.service');
const { cancelOAuthCallbackWait } = await import('@/services/native/deepLink.service');

const session = {
  access_token: 'at', refresh_token: 'rt', expires_at: 99,
  user: { id: 'u1', email: 'a@example.com', is_anonymous: false },
};

/** Waits until the browser was opened, then delivers `url` as a deep link. */
async function emitWhenOpened(url: string): Promise<void> {
  await vi.waitFor(() => expect(openUrl).toHaveBeenCalled());
  deepLinkHandler?.(['https://unrelated.example', url]);
}

beforeEach(() => {
  vi.clearAllMocks();
  deepLinkHandler = null;
});

describe('desktop supabaseService.auth OAuth', () => {
  it('opens the system browser and signs in from the deep link', async () => {
    pkce.signInWithOAuth.mockResolvedValue({ data: { url: 'https://provider/authorize' }, error: null });
    pkce.exchangeCodeForSession.mockResolvedValue({ data: { session }, error: null });
    main.setSession.mockResolvedValue({ data: { session }, error: null });

    const pending = supabaseService.auth.signInWithOAuth('github');
    await emitWhenOpened('tricki://auth/callback?code=abc');

    await expect(pending).resolves.toBe('signed_in');
    expect(pkce.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'github',
      options: { redirectTo: 'tricki://auth/callback', skipBrowserRedirect: true },
    });
    expect(openUrl).toHaveBeenCalledWith('https://provider/authorize');
    expect(pkce.exchangeCodeForSession).toHaveBeenCalledWith('abc');
    expect(main.setSession).toHaveBeenCalledWith({ access_token: 'at', refresh_token: 'rt' });
    expect(unlisten).toHaveBeenCalled();
  });

  it('resolves cancelled without a session when the user cancels the wait', async () => {
    pkce.signInWithOAuth.mockResolvedValue({ data: { url: 'https://provider/authorize' }, error: null });

    const pending = supabaseService.auth.signInWithOAuth('google');
    await vi.waitFor(() => expect(openUrl).toHaveBeenCalled());
    cancelOAuthCallbackWait();

    await expect(pending).resolves.toBe('cancelled');
    expect(main.setSession).not.toHaveBeenCalled();
  });

  it('maps a provider error before opening the browser', async () => {
    pkce.signInWithOAuth.mockResolvedValue({ data: { url: null }, error: { code: 'provider_disabled', message: 'disabled' } });

    await expect(supabaseService.auth.signInWithOAuth('google')).rejects.toMatchObject({ code: 'provider_disabled' });
    expect(openUrl).not.toHaveBeenCalled();
  });

  it('rejects an invalid code from the deep link', async () => {
    pkce.signInWithOAuth.mockResolvedValue({ data: { url: 'https://provider/authorize' }, error: null });
    pkce.exchangeCodeForSession.mockResolvedValue({ data: { session: null }, error: { code: 'bad_code_verifier', message: 'x' } });

    const pending = supabaseService.auth.signInWithOAuth('google');
    await emitWhenOpened('tricki://auth/callback?code=stale');

    await expect(pending).rejects.toMatchObject({ code: 'bad_code_verifier' });
    expect(main.setSession).not.toHaveBeenCalled();
  });

  it('surfaces access_denied from the deep link', async () => {
    pkce.signInWithOAuth.mockResolvedValue({ data: { url: 'https://provider/authorize' }, error: null });

    const pending = supabaseService.auth.signInWithOAuth('github');
    await emitWhenOpened('tricki://auth/callback?error=access_denied&error_description=denied');

    await expect(pending).rejects.toMatchObject({ code: 'access_denied' });
  });

  it('linkIdentity installs the implicit tokens returned for the guest', async () => {
    main.linkIdentity.mockResolvedValue({ data: { url: 'https://provider/link' }, error: null });
    main.setSession.mockResolvedValue({ data: { session }, error: null });

    const pending = supabaseService.auth.linkIdentity('google');
    await emitWhenOpened('tricki://auth/callback#access_token=at&refresh_token=rt');

    await expect(pending).resolves.toBe('signed_in');
    expect(main.linkIdentity).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'tricki://auth/callback', skipBrowserRedirect: true },
    });
  });
});
