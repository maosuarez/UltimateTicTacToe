import { beforeEach, describe, expect, it, vi } from 'vitest';

let native = true;
const sample = vi.fn();
vi.mock('@/services/native/metrics.service', () => ({
  metricsService: { isAvailable: () => native, sample: () => sample() },
}));

const { useMetricsStore } = await import('@/stores/metricsStore');
const m = () => useMetricsStore.getState();
const device = { cpuPercent: 30, memUsedBytes: 4, memTotalBytes: 16, sampledAt: 1_000 };
let scopes = 0;

beforeEach(() => {
  native = true;
  sample.mockReset().mockResolvedValue(device);
  scopes += 1;
  m().reset(`local:${scopes}`);
});

describe('metricsStore', () => {
  it('keeps per-move timings out of state until the next tick, then samples the device with the engine aggregates', async () => {
    m().recordMove('A', 10);
    m().recordMove('B', 30);
    expect(m().engine.agents).toEqual({});

    const point = await m().tick();
    expect(point).toMatchObject({ ...device, avgMoveMs: 20, gamesPerMinute: 0 });
    expect(m().device).toEqual([point]);
    expect(m().engine.agents.A).toMatchObject({ moves: 1, totalMoveMs: 10 });
    expect(m().deviceAvailable).toBe(true);
  });

  it('publishes game ends at once and flushes pending moves on demand', () => {
    m().recordGame(['A', 'B'], 5_000);
    expect(m().engine.gamesFinished).toBe(1);
    m().recordMove('A', 7);
    m().flush();
    expect(m().engine.agents.A.moves).toBe(1);
  });

  it('keeps 10 minutes of device samples', async () => {
    for (let i = 0; i < 305; i++) await m().tick();
    expect(m().device).toHaveLength(300);
  });

  it('reports the web build as unavailable instead of sampling', async () => {
    native = false;
    m().reset('local:web');
    expect(m().deviceAvailable).toBe(false);
    await expect(m().tick()).resolves.toBeNull();
    expect(sample).not.toHaveBeenCalled();
  });

  it('records a sampling failure for display', async () => {
    sample.mockRejectedValue(new Error('state not managed'));
    await expect(m().tick()).resolves.toBeNull();
    // The engine's own English text never reaches the screen: the store keeps a key.
    expect(m().deviceError).toBe('errors.generic');
  });

  it('a new scope starts empty; the same scope is kept', async () => {
    await m().tick();
    m().recordGame(['A', 'B'], 1);
    m().reset('online:t');
    expect(m()).toMatchObject({ scope: 'online:t', device: [], remote: {} });
    expect(m().engine.gamesFinished).toBe(0);
    await m().tick();
    m().reset('online:t');
    expect(m().device).toHaveLength(1);
  });

  it('collects remote samples of the current online tournament only', () => {
    m().reset('online:t');
    const point = { cpuPercent: 1, memUsedBytes: 2, memTotalBytes: 3, avgMoveMs: 4, gamesPerMinute: 5, sampledAt: 6 };
    m().addRemoteSample({ tournamentId: 't', participantId: 'p1', ...point });
    m().addRemoteSample({ tournamentId: 'other', participantId: 'p1', ...point });
    m().addRemoteSample({ tournamentId: 't', participantId: 'p1', ...point, sampledAt: 8 });
    expect(m().remote).toEqual({ p1: [point, { ...point, sampledAt: 8 }] });
  });
});
