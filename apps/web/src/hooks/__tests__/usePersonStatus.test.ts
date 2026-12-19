import { afterEach, describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useFriendsStore } from '@/stores/friends.store';
import { useUserStore } from '@/stores/userStore';
import { usePersonStatus } from '../usePersonStatus';

afterEach(() => {
  useFriendsStore.setState({ presence: {} });
  useUserStore.setState({ session: null });
});

describe('usePersonStatus', () => {
  it('knows the user, the friends with known presence, and nobody else', () => {
    useUserStore.setState({ session: { userId: 'me' } as never });
    useFriendsStore.setState({ presence: { f1: 'away', f2: 'offline' } });
    const { result } = renderHook(() => usePersonStatus());
    expect(result.current('me')).toBe('online');
    expect(result.current('f1')).toBe('away');
    expect(result.current('f2')).toBe('offline');
    expect(result.current('stranger')).toBeUndefined();
  });
});
