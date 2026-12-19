import { renderHook } from '@testing-library/react-native';
import { BackHandler, Platform } from 'react-native';
import { useAndroidBack } from '../useAndroidBack';

const remove = jest.fn();
let listener: (() => boolean | null | undefined) | null = null;
const add = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_n, l) => {
  listener = l as () => boolean;
  return { remove };
});
const original = Platform.OS;

beforeEach(() => { jest.clearAllMocks(); listener = null; Platform.OS = 'android'; });
afterAll(() => { Platform.OS = original; });

describe('useAndroidBack', () => {
  it('forwards the handler return value (true consumes, false lets the system exit)', async () => {
    let result = true;
    await renderHook(() => useAndroidBack(true, () => result));
    expect(listener?.()).toBe(true);
    result = false;
    expect(listener?.()).toBe(false);
  });

  it('removes the listener on unmount and when disabled', async () => {
    const { unmount } = await renderHook(() => useAndroidBack(true, () => true));
    await unmount();
    expect(remove).toHaveBeenCalledTimes(1);
    const off = await renderHook(() => useAndroidBack(false, () => true));
    expect(add).toHaveBeenCalledTimes(1);
    await off.unmount();
  });

  it('does nothing on iOS', async () => {
    Platform.OS = 'ios';
    await renderHook(() => useAndroidBack(true, () => true));
    expect(add).not.toHaveBeenCalled();
  });
});
