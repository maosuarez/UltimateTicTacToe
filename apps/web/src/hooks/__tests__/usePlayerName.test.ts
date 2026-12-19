import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { setAppLanguage } from '@/services/i18n';
import { useUserStore } from '@/stores/userStore';
import { usePlayerIdentity, usePlayerName } from '../usePlayerName';

const base = { userId: 'u1', accessToken: 'at', refreshToken: 'rt', expiresAt: 1, emailConfirmed: false };
const loadUsername = vi.fn(async () => {});

function nameFor(email: string, isAnonymous: boolean, username: string | null): string {
  useUserStore.setState({ session: { ...base, email, isAnonymous }, isGuest: isAnonymous, username, loadUsername });
  const { result, unmount } = renderHook(() => usePlayerName());
  unmount();
  return result.current;
}

afterEach(async () => {
  cleanup();
  vi.clearAllMocks();
  await setAppLanguage('en');
});

describe('usePlayerName', () => {
  it('uses the username and never the email prefix', () => {
    expect(nameFor('jane.doe@x.com', false, 'nova')).toBe('nova');
    expect(loadUsername).not.toHaveBeenCalled();
    expect(nameFor('jane.doe@x.com', false, null)).toBe('Player');
    expect(loadUsername).toHaveBeenCalledTimes(1);
  });

  it('reports loading, failed and ready for a signed-in account', () => {
    const statusFor = (username: string | null, usernameFailed: boolean) => {
      useUserStore.setState({ session: { ...base, email: 'jane.doe@x.com', isAnonymous: false }, isGuest: false, username, usernameFailed, loadUsername });
      const { result, unmount } = renderHook(() => usePlayerIdentity());
      unmount();
      return result.current;
    };
    expect(statusFor(null, false)).toMatchObject({ name: 'Player', status: 'loading' });
    expect(statusFor(null, true)).toMatchObject({ name: 'Player', status: 'failed' });
    expect(statusFor('nova', false)).toMatchObject({ name: 'nova', status: 'ready' });
  });

  it('never gates a guest', () => {
    useUserStore.setState({ session: { ...base, email: '', isAnonymous: true }, isGuest: true, username: null, usernameFailed: false, loadUsername });
    const { result } = renderHook(() => usePlayerIdentity());
    expect(result.current).toMatchObject({ name: 'Guest', status: 'ready' });
  });

  it('never yields an empty name', async () => {
    expect(nameFor('', true, null)).toBe('Guest');
    expect(nameFor('', false, '  ')).toBe('Player');
    await setAppLanguage('es');
    expect(nameFor('', true, null)).toBe('Invitado');
    expect(nameFor('', false, null)).toBe('Jugador');
  });
});
