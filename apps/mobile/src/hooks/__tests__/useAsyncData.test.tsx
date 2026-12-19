import { renderHook, act } from '@testing-library/react-native';
import { LOAD_DEADLINE_MS, useAsyncData } from '../useAsyncData';
import { ERROR_TEXT } from '../../utils/errorMessage';

interface Deferred<T> { promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void }
function deferred<T>(): Deferred<T> {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

beforeEach(() => { jest.spyOn(console, 'warn').mockImplementation(() => undefined); });
afterEach(() => { jest.restoreAllMocks(); });

describe('useAsyncData', () => {
  it('loads, then reports data', async () => {
    const { result } = await renderHook(() => useAsyncData(async () => 'ok', true));
    await act(async () => {});
    expect(result.current).toMatchObject({ data: 'ok', loading: false, error: null });
  });

  it('is idle when disabled', async () => {
    const load = jest.fn(async () => 'x');
    const { result } = await renderHook(() => useAsyncData(load, false));
    expect(load).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ data: null, loading: false });
  });

  it('turns a failure into readable text and recovers on retry', async () => {
    const load = jest.fn().mockRejectedValueOnce({ code: '42P01', message: 'relation "x" does not exist' }).mockResolvedValue('ok');
    const { result } = await renderHook(() => useAsyncData(load, true));
    await act(async () => {});
    expect(result.current).toMatchObject({ data: null, loading: false, error: ERROR_TEXT.generic });
    await act(async () => { result.current.retry(); });
    expect(result.current).toMatchObject({ data: 'ok', error: null, loading: false });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('shows loading during a retry and ignores a second tap', async () => {
    const second = deferred<string>();
    const load = jest.fn().mockRejectedValueOnce(new Error('x')).mockReturnValueOnce(second.promise);
    const { result } = await renderHook(() => useAsyncData(load, true));
    await act(async () => {});
    await act(async () => { result.current.retry(); result.current.retry(); });
    expect(result.current.loading).toBe(true);
    await act(async () => { result.current.retry(); });
    expect(load).toHaveBeenCalledTimes(2);
    await act(async () => { second.resolve('done'); });
    expect(result.current).toMatchObject({ data: 'done', loading: false, error: null });
  });

  it('keeps the data on screen when a refresh fails', async () => {
    const load = jest.fn().mockResolvedValueOnce(['a']).mockRejectedValueOnce(new TypeError('Network request failed'));
    const { result } = await renderHook(() => useAsyncData(load, true));
    await act(async () => {});
    await act(async () => { result.current.reload(); });
    expect(result.current.data).toEqual(['a']);
    expect(result.current.error).toBe(ERROR_TEXT.offline);
  });

  it('ignores a late answer from the previous user', async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const load = jest.fn((id: string) => (id === 'u1' ? first.promise : second.promise));
    const { result, rerender } = await renderHook(({ id }: { id: string }) => useAsyncData(() => load(id), true, [id]), { initialProps: { id: 'u1' } });
    await rerender({ id: 'u2' });
    await act(async () => { second.resolve('data of u2'); });
    await act(async () => { first.resolve('data of u1'); });
    expect(result.current.data).toBe('data of u2');
  });

  it('shows nothing of the previous user while the next one loads', async () => {
    const next = deferred<string>();
    const load = jest.fn((id: string) => (id === 'u1' ? Promise.resolve('data of u1') : next.promise));
    const { result, rerender } = await renderHook(({ id }: { id: string }) => useAsyncData(() => load(id), true, [id]), { initialProps: { id: 'u1' } });
    await act(async () => {});
    expect(result.current.data).toBe('data of u1');
    await rerender({ id: 'u2' });
    expect(result.current).toMatchObject({ data: null, loading: true });
    await act(async () => { next.resolve('data of u2'); });
  });

  it('a late failure of a superseded request does not replace the newer answer', async () => {
    const slow = deferred<string>();
    const load = jest.fn().mockReturnValueOnce(slow.promise).mockResolvedValueOnce('fresh');
    const { result } = await renderHook(() => useAsyncData(load, true));
    await act(async () => { result.current.reload(); });
    await act(async () => { slow.reject(new Error('old failure')); });
    expect(result.current).toMatchObject({ data: 'fresh', error: null, loading: false });
  });

  it('gives up on a request that never answers, and can try again', async () => {
    jest.useFakeTimers();
    try {
      const load = jest.fn().mockReturnValueOnce(new Promise<string>(() => undefined)).mockResolvedValue('ok');
      const { result } = await renderHook(() => useAsyncData(load, true));
      expect(result.current.loading).toBe(true);
      await act(async () => { await jest.advanceTimersByTimeAsync(LOAD_DEADLINE_MS); });
      expect(result.current).toMatchObject({ loading: false, error: ERROR_TEXT.timeout });
      await act(async () => { result.current.retry(); });
      expect(result.current).toMatchObject({ data: 'ok', error: null });
    } finally { jest.useRealTimers(); }
  });

  it('does not touch state after unmount', async () => {
    const late = deferred<string>();
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { unmount } = await renderHook(() => useAsyncData(() => late.promise, true));
    await unmount();
    await act(async () => { late.resolve('x'); });
    expect(error).not.toHaveBeenCalled();
  });
});
