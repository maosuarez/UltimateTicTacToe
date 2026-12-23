// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useGameStore } from '@/stores/gameStore';
import { useNetworkStore } from '@/stores/network.store';
import { useUserStore } from '@/stores/userStore';
import { usePlayerIds } from '../usePlayerIds';

const ids = () => renderHook(() => usePlayerIds()).result.current;

describe('usePlayerIds', () => {
  beforeEach(() => {
    useUserStore.setState({ session: { userId: 'me' } as never }); // only the id matters here
    useNetworkStore.setState({ mySide: 'O', myUserId: 'me', opponentUserId: 'rival' });
  });

  it('puts each account on its side of an online match', () => {
    useGameStore.setState({ mode: 'online', botSide: null });
    expect(ids()).toEqual({ X: 'rival', O: 'me' });
  });

  it('gives a bot no account', () => {
    useGameStore.setState({ mode: 'ai', botSide: 'X' });
    expect(ids()).toEqual({ X: null, O: 'me' });
  });

  it('gives no account to two people sharing the device', () => {
    useGameStore.setState({ mode: 'local', botSide: null });
    expect(ids()).toEqual({ X: null, O: null });
  });
});
