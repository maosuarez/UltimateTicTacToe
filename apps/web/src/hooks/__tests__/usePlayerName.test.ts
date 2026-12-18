import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { setAppLanguage } from '@/services/i18n';
import { useUserStore } from '@/stores/userStore';
import { usePlayerName } from '../usePlayerName';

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
  it('prefers the username, then the email prefix', () => {
    expect(nameFor('mao@x.com', false, 'Mao')).toBe('Mao');
    expect(loadUsername).not.toHaveBeenCalled();
    expect(nameFor('mao@x.com', false, null)).toBe('mao');
    expect(loadUsername).toHaveBeenCalledTimes(1);
  });

  it('never yields an empty name', async () => {
    expect(nameFor('', true, null)).toBe('Guest');
    expect(nameFor('', false, '  ')).toBe('Player');
    await setAppLanguage('es');
    expect(nameFor('', true, null)).toBe('Invitado');
    expect(nameFor('', false, null)).toBe('Jugador');
  });
});
