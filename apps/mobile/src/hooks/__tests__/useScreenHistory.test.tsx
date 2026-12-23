import { renderHook, act } from '@testing-library/react-native';
import { useScreenHistory } from '../useScreenHistory';

describe('useScreenHistory', () => {
  it('navigates, goes back, and reports false at Play', async () => {
    const { result } = await renderHook(() => useScreenHistory('u1'));
    await act(async () => result.current.navigate('profile'));
    await act(async () => result.current.navigate('achievements'));
    let handled = false;
    await act(async () => { handled = result.current.back(); });
    expect(handled).toBe(true);
    expect(result.current.screen).toBe('profile');
    await act(async () => { result.current.back(); });
    expect(result.current.screen).toBe('home');
    await act(async () => { handled = result.current.back(); });
    expect(handled).toBe(false);
  });

  it('resets to Play when the session changes', async () => {
    const { result, rerender } = await renderHook((k: string | null) => useScreenHistory(k), { initialProps: 'u1' as string | null });
    await act(async () => result.current.navigate('profile'));
    await act(async () => result.current.navigate('achievements'));
    await rerender(null);
    expect(result.current.screen).toBe('home');
    await act(async () => { expect(result.current.back()).toBe(false); });
  });
});
