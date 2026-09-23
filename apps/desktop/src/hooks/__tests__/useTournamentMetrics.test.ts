// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sample = vi.fn();
vi.mock('@/services/native/metrics.service', () => ({
  metricsService: { isAvailable: () => true, sample: () => sample() },
}));

const { useTournamentMetrics } = await import('@/hooks/useTournamentMetrics');
const { useMetricsStore } = await import('@/stores/metricsStore');
const { useOnlineTournamentStore, useTournamentStore } = await import('@/stores/tournamentStore');

const device = { cpuPercent: 30, memUsedBytes: 4, memTotalBytes: 16, sampledAt: 1_000 };
const publishMetrics = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  sample.mockReset().mockResolvedValue(device);
  publishMetrics.mockReset();
  useMetricsStore.getState().reset(`local:${Math.random()}`);
  useTournamentStore.setState({ status: 'idle' });
  useOnlineTournamentStore.setState({ runnerStatus: 'idle', publishMetrics });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useTournamentMetrics', () => {
  it('samples every 2 s only while the local run is active', async () => {
    const { result } = renderHook(() => useTournamentMetrics('local'));
    await act(() => vi.advanceTimersByTimeAsync(4_000));
    expect(sample).not.toHaveBeenCalled();

    act(() => useTournamentStore.setState({ status: 'running' }));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(sample).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(6_000));
    expect(sample).toHaveBeenCalledTimes(4);
    expect(result.current.device).toHaveLength(4);

    act(() => useTournamentStore.setState({ status: 'finished' }));
    await act(() => vi.advanceTimersByTimeAsync(6_000));
    expect(sample).toHaveBeenCalledTimes(4);
    expect(publishMetrics).not.toHaveBeenCalled();
  });

  it('publishes each sample on the bus while this node plays online games', async () => {
    useOnlineTournamentStore.setState({ runnerStatus: 'running' });
    renderHook(() => useTournamentMetrics('online'));
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(publishMetrics).toHaveBeenCalledTimes(2);
    expect(publishMetrics).toHaveBeenLastCalledWith(expect.objectContaining({ cpuPercent: 30, avgMoveMs: 0 }));
  });

  it('stops sampling when the view unmounts', async () => {
    useTournamentStore.setState({ status: 'running' });
    const { unmount } = renderHook(() => useTournamentMetrics('local'));
    await act(() => vi.advanceTimersByTimeAsync(0));
    unmount();
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(sample).toHaveBeenCalledTimes(1);
  });
});
