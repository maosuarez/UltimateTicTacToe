// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useOnlineIdentity } from '../useOnlineIdentity';
import { useUserStore } from '../../stores/userStore';

const session = { userId: 'u1', email: '', accessToken: 'a', refreshToken: 'r', expiresAt: 1, isAnonymous: false };

describe('useOnlineIdentity', () => {
  beforeEach(() => useUserStore.setState({ session, isGuest: false, profile: null, isLoading: false, error: null }));

  it('waits while the profile loads', () => {
    useUserStore.setState({ isLoading: true });
    expect(renderHook(() => useOnlineIdentity()).result.current).toMatchObject({ ready: false, failed: false });
  });

  it('still offers a retry when a later request cleared the shared error', () => {
    expect(renderHook(() => useOnlineIdentity()).result.current).toMatchObject({ ready: false, failed: true });
  });

  it('never blocks a guest', () => {
    useUserStore.setState({ isGuest: true });
    expect(renderHook(() => useOnlineIdentity()).result.current).toMatchObject({ ready: true, failed: false });
  });
});
