import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLocalTransport } from '@/services/transport/localTransport';
import { METRICS_DESKTOP_ONLY, metricsService } from '@/services/native/metrics.service';

const sample = { cpuPercent: 12.5, memUsedBytes: 4_000, memTotalBytes: 16_000, sampledAt: 1_700_000_000_000 };

afterEach(() => setLocalTransport(null));

describe('metricsService', () => {
  it('sample invokes system_metrics and returns the device sample', async () => {
    const invoke = vi.fn().mockResolvedValue(sample);
    setLocalTransport({ isNative: true, invoke });
    expect(metricsService.isAvailable()).toBe(true);
    await expect(metricsService.sample()).resolves.toEqual(sample);
    expect(invoke).toHaveBeenCalledExactlyOnceWith('system_metrics');
  });

  it('is unavailable in the web build and rejects without invoking', async () => {
    const invoke = vi.fn();
    setLocalTransport({ isNative: false, invoke });
    expect(metricsService.isAvailable()).toBe(false);
    await expect(metricsService.sample()).rejects.toThrow(METRICS_DESKTOP_ONLY);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('rejects when the runtime answers nothing, and propagates a native rejection', async () => {
    setLocalTransport({ isNative: true, invoke: vi.fn().mockResolvedValue(undefined) });
    await expect(metricsService.sample()).rejects.toThrow(METRICS_DESKTOP_ONLY);
    setLocalTransport({ isNative: true, invoke: vi.fn().mockRejectedValue('state not managed') });
    await expect(metricsService.sample()).rejects.toBe('state not managed');
  });
});
