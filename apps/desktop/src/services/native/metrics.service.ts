import type { DeviceMetricsSample } from '@ultimate-tricki/types';
import { getLocalTransport } from '@/services/transport/localTransport';

export const METRICS_DESKTOP_ONLY = 'Device metrics are only available in the desktop application.';

/**
 * IPC wrapper for the native `system_metrics` command (this device's CPU and
 * memory usage). Desktop only: in the web build `sample` rejects with
 * METRICS_DESKTOP_ONLY.
 */
export const metricsService = {
  /** True when device metrics can be sampled (native runtime). */
  isAvailable(): boolean {
    return getLocalTransport().isNative;
  },

  /** One sample now. CPU usage is measured since the previous sample (0 on the first). */
  async sample(): Promise<DeviceMetricsSample> {
    const transport = getLocalTransport();
    if (!transport.isNative) throw new Error(METRICS_DESKTOP_ONLY);
    const sample = await transport.invoke<DeviceMetricsSample | undefined>('system_metrics');
    if (sample === undefined) throw new Error(METRICS_DESKTOP_ONLY);
    return sample;
  },
};
