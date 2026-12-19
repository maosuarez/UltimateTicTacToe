import { renderHook, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const mockSave = jest.fn();
jest.mock('../../services/supabase.service', () => ({
  supabaseService: { matches: { saveMatch: (...a: unknown[]) => mockSave(...a) } },
  isSupabaseConfigured: () => true,
  newId: () => 'client-id',
}));

import { useOnlineResultSave } from '../useOnlineResultSave';
import { useGameStore } from '../../stores/gameStore';
import { useNetworkStore } from '../../stores/network.store';
import { useUserStore } from '../../stores/userStore';
import { storageService } from '../../services/storage.service';
import { timed } from '@ultimate-tricki/game-core';

beforeEach(async () => {
  await AsyncStorage.clear();
  mockSave.mockReset().mockResolvedValue({});
  useGameStore.getState().resetGame();
  useGameStore.getState().startOnlineGame('Ana', 'Ben', timed(300));
  useUserStore.setState({ session: { userId: 'me', email: '', accessToken: '', refreshToken: '', expiresAt: 0, isAnonymous: false }, isGuest: false });
  useNetworkStore.setState({ activeMatchId: null, wasAuthoritative: false, mySide: 'O' });
});

const finish = async (): Promise<void> => { await act(async () => { useGameStore.setState({ gameWinner: 'X' }); }); };

describe('useOnlineResultSave', () => {
  it('stores the server id of an authoritative match with the phone copy and does not save it again', async () => {
    useNetworkStore.setState({ wasAuthoritative: true });
    const { rerender } = await renderHook(() => useOnlineResultSave());
    await act(async () => { useNetworkStore.setState({ activeMatchId: 'server-1' }); });
    await act(async () => { useNetworkStore.setState({ activeMatchId: null }); useGameStore.setState({ gameWinner: 'X' }); });
    await rerender({});
    expect(mockSave).not.toHaveBeenCalled();
    expect(await storageService.getMatchHistory()).toEqual([
      expect.objectContaining({ cloudId: 'server-1', mode: 'online', mySide: 'O', ownerId: 'me', result: 'x' }),
    ]);
  });

  it('saves a client-side match under one id shared with the phone copy', async () => {
    await renderHook(() => useOnlineResultSave());
    await finish();
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(mockSave.mock.calls[0][0]).toMatchObject({ id: 'client-id', mode: 'online', playerOId: 'me', playerXId: null });
    expect(await storageService.getMatchHistory()).toEqual([expect.objectContaining({ id: 'client-id', cloudId: 'client-id' })]);
  });
});
